# Zedlo API Documentation

## Open3DFlow Specification

Zedlo implements the Open3DFlow standard for 3D flowchart interchange.

### Specification Location

The Open3DFlow specification is maintained as an independent project:
- **Repository**: `../../open3dflow/`
- **Specification**: [../../open3dflow/spec/spec.zh-CN.md](../../open3dflow/spec/spec.zh-CN.md) (Chinese)
- **Specification**: [../../open3dflow/spec/spec.md](../../open3dflow/spec/spec.md) (English)
- **Schemas**: [../../open3dflow/schemas/](../../open3dflow/schemas/)

### TypeScript Implementation

Zedlo's Open3DFlow implementation is located at:
- **Types**: `src/open3dflow/types.ts`
- **Converters**: `src/open3dflow/converters.ts`

## FlowGraph Schema

Zedlo's internal data format is defined in:
- [flowgraph-schema.json](./flowgraph-schema.json)

This is Zedlo's internal format, which can be converted to/from Open3DFlow using the converters.

## License

MIT License - see [LICENSE](../../LICENSE) for details.

