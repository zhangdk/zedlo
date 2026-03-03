# Security Policy

## Reporting Security Vulnerabilities

If you discover a security vulnerability in Zedlo, please report it privately.

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, please send an email to: security@zedlo.dev

Include the following information:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fixes (if any)

## Response Timeline

- **Initial Response**: Within 48 hours
- **Status Update**: Within 7 days
- **Fix Release**: Depends on severity

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.x.x   | :white_check_mark: |

## Security Best Practices

### For Users

1. **Keep Updated**: Always use the latest version
2. **Validate Input**: Be cautious with imported files from untrusted sources
3. **Browser Security**: Use modern browsers with security updates
4. **Data Privacy**: Sensitive diagrams should not be shared publicly

### For Developers

1. **Input Validation**
   - Sanitize all user input
   - Validate imported file formats
   - Limit file sizes

2. **XSS Prevention**
   - Escape HTML in node labels
   - Sanitize markdown content
   - Use Content Security Policy

3. **Resource Limits**
   - Limit node/edge counts
   - Prevent memory exhaustion
   - Implement timeouts

4. **Dependency Security**
   - Regularly update dependencies
   - Run `npm audit` before releases
   - Review security advisories

## Known Security Considerations

### Browser Storage
- Data stored in IndexedDB (local only)
- No automatic cloud sync
- Clear browser data removes all projects

### File Import
- Mermaid/DrawIO/PlantUML parsers validate input
- Large files may cause performance issues
- Malformed files are rejected gracefully

### WebGL Rendering
- Uses Three.js (regularly updated)
- No shader injection vulnerabilities
- Resource limits prevent DoS

## Acknowledgments

We appreciate responsible disclosure and will acknowledge security researchers who help improve Zedlo's security.
