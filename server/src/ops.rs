//! Operational numbers for /metrics: the process (from /proc, so Linux
//! only; elsewhere those lines are left out), the container's limits
//! (cgroup v2), the host, the database files, and counters the server keeps.

use std::fmt::Write;
use std::sync::atomic::{AtomicI64, AtomicU64, Ordering::Relaxed};
use std::time::Duration;

/// Counters kept while the server runs.
#[derive(Default)]
pub struct Counters {
    /// Open websockets, title screens that only look included.
    pub connections: AtomicI64,
    pub messages: AtomicU64,
    pub malformed: AtomicU64,
    pub kicks: AtomicU64,
    pub logins: AtomicU64,
    pub logins_failed: AtomicU64,
    login_micros: AtomicU64,
    pub saves: AtomicU64,
    db_calls: AtomicU64,
    db_micros: AtomicU64,
    pub db_errors: AtomicU64,
    ticks: AtomicU64,
    tick_micros: AtomicU64,
    /// The slowest tick since the last scrape.
    tick_max_micros: AtomicU64,
}

impl Counters {
    pub fn tick(&self, took: Duration) {
        let us = took.as_micros() as u64;
        self.ticks.fetch_add(1, Relaxed);
        self.tick_micros.fetch_add(us, Relaxed);
        self.tick_max_micros.fetch_max(us, Relaxed);
    }

    pub fn db(&self, took: Duration) {
        self.db_calls.fetch_add(1, Relaxed);
        self.db_micros.fetch_add(took.as_micros() as u64, Relaxed);
    }

    pub fn login(&self, took: Duration) {
        self.logins.fetch_add(1, Relaxed);
        self.login_micros.fetch_add(took.as_micros() as u64, Relaxed);
    }
}

fn put(out: &mut String, name: &str, kind: &str, help: &str, value: impl std::fmt::Display) {
    let _ = writeln!(out, "# HELP {name} {help}\n# TYPE {name} {kind}\n{name} {value}");
}

fn secs(us: u64) -> String {
    format!("{:.6}", us as f64 / 1e6)
}

/// Everything above, Prometheus text.
pub fn metrics(c: &Counters, db_path: &str) -> String {
    let mut out = String::new();
    let o = &mut out;
    put(o, "wow_connections", "gauge", "Open websockets.", c.connections.load(Relaxed));
    put(o, "wow_messages_total", "counter", "Messages from clients.", c.messages.load(Relaxed));
    put(o, "wow_messages_malformed_total", "counter", "Messages that were not understood.", c.malformed.load(Relaxed));
    put(o, "wow_kicks_total", "counter", "Clients thrown out for silence or junk.", c.kicks.load(Relaxed));
    put(o, "wow_logins_total", "counter", "Logins tried.", c.logins.load(Relaxed));
    put(o, "wow_logins_failed_total", "counter", "Logins refused or broken.", c.logins_failed.load(Relaxed));
    put(o, "wow_login_seconds_total", "counter", "Time spent on logins (password hashing).", secs(c.login_micros.load(Relaxed)));
    put(o, "wow_saves_total", "counter", "Heroes written to disk.", c.saves.load(Relaxed));
    put(o, "wow_db_calls_total", "counter", "Database calls.", c.db_calls.load(Relaxed));
    put(o, "wow_db_seconds_total", "counter", "Time spent in database calls.", secs(c.db_micros.load(Relaxed)));
    put(o, "wow_db_errors_total", "counter", "Database calls that failed.", c.db_errors.load(Relaxed));
    put(o, "wow_ticks_total", "counter", "World ticks (10 a second).", c.ticks.load(Relaxed));
    put(o, "wow_tick_seconds_total", "counter", "Time spent in world ticks.", secs(c.tick_micros.load(Relaxed)));
    put(o, "wow_tick_max_seconds", "gauge", "The slowest tick since the last scrape.", secs(c.tick_max_micros.swap(0, Relaxed)));
    for (suffix, help, file) in [("", "The database file.", db_path.to_string()), ("_wal", "Its write-ahead log.", format!("{db_path}-wal"))] {
        if let Ok(m) = std::fs::metadata(&file) {
            put(o, &format!("wow_db{suffix}_file_bytes"), "gauge", help, m.len());
        }
    }
    process(o);
    container(o);
    host(o);
    out
}

/// CPU, memory, threads and files of this process, as Prometheus clients name them.
fn process(o: &mut String) {
    if let Some(s) = std::fs::read_to_string("/proc/self/stat").ok().and_then(|t| parse_stat(&t)) {
        put(o, "process_cpu_seconds_total", "counter", "User and system CPU time.", format!("{:.2}", s.cpu_seconds));
        put(o, "process_threads", "gauge", "Threads.", s.threads);
    }
    if let Ok(t) = std::fs::read_to_string("/proc/self/status") {
        for (key, name, help) in [
            ("VmRSS", "process_resident_memory_bytes", "Resident memory."),
            ("VmHWM", "process_resident_memory_max_bytes", "Peak resident memory."),
            ("VmSize", "process_virtual_memory_bytes", "Virtual memory."),
        ] {
            if let Some(kb) = status_kb(&t, key) {
                put(o, name, "gauge", help, kb * 1024);
            }
        }
    }
    if let Ok(dir) = std::fs::read_dir("/proc/self/fd") {
        put(o, "process_open_fds", "gauge", "Open file descriptors.", dir.count());
    }
    if let Some(n) = std::fs::read_to_string("/proc/self/limits").ok().and_then(|t| max_open_files(&t)) {
        put(o, "process_max_fds", "gauge", "Most file descriptors allowed.", n);
    }
}

/// The container's memory use and its limits (cgroup v2).
fn container(o: &mut String) {
    let read = |f: &str| std::fs::read_to_string(format!("/sys/fs/cgroup/{f}")).ok();
    if let Some(n) = read("memory.current").and_then(|t| t.trim().parse::<u64>().ok()) {
        put(o, "wow_container_memory_bytes", "gauge", "Memory the container uses, page cache included.", n);
    }
    // "max" is no limit: then the line is left out
    if let Some(n) = read("memory.max").and_then(|t| t.trim().parse::<u64>().ok()) {
        put(o, "wow_container_memory_limit_bytes", "gauge", "The container's memory limit.", n);
    }
    if let Some(cores) = read("cpu.max").and_then(|t| cpu_quota(&t)) {
        put(o, "wow_container_cpu_limit_cores", "gauge", "The container's CPU limit.", format!("{cores:.2}"));
    }
    if let Ok(n) = std::thread::available_parallelism() {
        put(o, "wow_cpus", "gauge", "CPUs the server may use.", n);
    }
}

/// The machine: load and memory.
fn host(o: &mut String) {
    if let Some(load) = std::fs::read_to_string("/proc/loadavg").ok().and_then(|t| t.split_whitespace().next()?.parse::<f64>().ok()) {
        put(o, "wow_host_load1", "gauge", "The host's load over the last minute.", load);
    }
    if let Ok(t) = std::fs::read_to_string("/proc/meminfo") {
        if let Some(kb) = status_kb(&t, "MemTotal") {
            put(o, "wow_host_memory_bytes", "gauge", "The host's memory.", kb * 1024);
        }
        if let Some(kb) = status_kb(&t, "MemAvailable") {
            put(o, "wow_host_memory_available_bytes", "gauge", "The host's memory still free for use.", kb * 1024);
        }
    }
}

struct Stat {
    cpu_seconds: f64,
    threads: u64,
}

/// /proc/self/stat: user and system time are fields 14 and 15, threads 20.
fn parse_stat(text: &str) -> Option<Stat> {
    // the name in brackets may hold spaces: count from after it
    let rest: Vec<&str> = text.get(text.rfind(')')? + 1..)?.split_whitespace().collect();
    let field = |n: usize| rest.get(n - 3)?.parse::<u64>().ok();
    // ponytail: ticks are taken as 1/100 s, Linux's USER_HZ on every common
    // build; reading sysconf(_SC_CLK_TCK) needs libc
    Some(Stat { cpu_seconds: (field(14)? + field(15)?) as f64 / 100.0, threads: field(20)? })
}

/// A "Key:   1234 kB" line of /proc/self/status or /proc/meminfo.
fn status_kb(text: &str, key: &str) -> Option<u64> {
    text.lines()
        .find_map(|l| l.strip_prefix(key)?.strip_prefix(':'))?
        .split_whitespace()
        .next()?
        .parse()
        .ok()
}

/// The soft limit on the "Max open files" line of /proc/self/limits.
fn max_open_files(text: &str) -> Option<u64> {
    text.lines().find_map(|l| l.strip_prefix("Max open files")?.split_whitespace().next()?.parse().ok())
}

/// cgroup cpu.max: "quota period" in microseconds, or "max period" for none.
fn cpu_quota(text: &str) -> Option<f64> {
    let mut parts = text.split_whitespace();
    let quota: f64 = parts.next()?.parse().ok()?;
    let period: f64 = parts.next()?.parse().ok()?;
    (period > 0.0).then(|| quota / period)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_kernels_numbers() {
        let stat = "4242 (wow server) S 1 4242 4242 0 -1 4194560 2263 0 0 0 150 50 0 0 20 0 7 0 12345 0 0";
        let s = parse_stat(stat).unwrap();
        assert_eq!((s.cpu_seconds, s.threads), (2.0, 7));
        assert_eq!(status_kb("Name:\twow\nVmRSS:\t   20480 kB\n", "VmRSS"), Some(20480));
        assert_eq!(status_kb("VmRSSx: 1 kB\n", "VmRSS"), None);
        let limits = "Limit                     Soft Limit           Hard Limit           Units\nMax open files            1048576              1048576              files\n";
        assert_eq!(max_open_files(limits), Some(1_048_576));
        assert_eq!(cpu_quota("150000 100000\n"), Some(1.5));
        assert_eq!(cpu_quota("max 100000\n"), None);
    }

    #[test]
    fn metrics_count_and_reset_the_slowest_tick() {
        let c = Counters::default();
        c.tick(Duration::from_millis(3));
        c.tick(Duration::from_millis(1));
        let m = metrics(&c, "/nowhere.sqlite");
        assert!(m.contains("wow_ticks_total 2\n"), "{m}");
        assert!(m.contains("wow_tick_seconds_total 0.004000\n"), "{m}");
        assert!(m.contains("wow_tick_max_seconds 0.003000\n"), "{m}");
        assert!(metrics(&c, "/nowhere.sqlite").contains("wow_tick_max_seconds 0.000000\n"));
        assert!(!m.contains("wow_db_file_bytes"), "no file, no line");
        if std::path::Path::new("/proc/self/stat").exists() {
            assert!(m.contains("process_resident_memory_bytes "), "{m}");
            assert!(m.contains("process_cpu_seconds_total "), "{m}");
        }
    }
}
