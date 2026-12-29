# QuantiFi Adapter

The only integration boundary allowed to import documented public exports from @thezelijah/quanti-fi.

Responsibilities include reading upstream catalogue metadata, verifying package compatibility, exposing typed calls to public SDK APIs and mapping errors without leaking diagnostics.

Never import QuantiFi internal source or dist paths. Never duplicate formula implementations.
