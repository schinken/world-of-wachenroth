# bookworm builder to match the distroless (Debian 12) runtime's glibc
FROM rust:1-bookworm AS build
WORKDIR /app
# build the dependencies once, cached until Cargo.toml or Cargo.lock change
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && cargo build --release && rm -rf src
COPY src src
RUN touch src/main.rs && cargo build --release

FROM gcr.io/distroless/cc-debian12:nonroot
WORKDIR /app
COPY --from=build /app/target/release/wow-server /app/wow-server
COPY spawns.json /app/spawns.json
ENV PORT=7777 SPAWNS=/app/spawns.json RUST_LOG=info
EXPOSE 7777
USER nonroot
ENTRYPOINT ["/app/wow-server"]
