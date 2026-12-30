# QuantiFi SDK Adapter

The only runtime import boundary for `@thezelijah/quanti-fi`.

The adapter consumes the public `@thezelijah/quanti-fi/catalog` subpath from SDK version `0.2.0`. It exposes the immutable formula catalogue, domain taxonomy, exact descriptor lookup, and search through an application-owned port. It does not transform formula definitions or maintain a local catalogue.

The application and server layers must not import QuantiFi directly. Do not import package-internal `src` or `dist` paths, scrape documentation at runtime, spawn the Commander CLI, or use catalogue method references for dynamic dispatch.
