# Lambda API Documentation

## OpenAPI Specification

Complete OpenAPI 3.0 specification for Payment Lambda APIs.

---

## 📋 Files Created

| File | Purpose |
|---|---|
| `lambda-openapi-spec.yml` | OpenAPI 3.0 specification |
| `swagger-ui.html` | Standalone Swagger UI viewer |
| `API_USAGE.md` | This documentation |

---

## 🚀 Usage Options

### Option 1: Import to Postman (Recommended)

**Steps:**
1. Open Postman
2. Click **Import** button
3. Select **File** tab
4. Choose `lambda-openapi-spec.yml`
5. Click **Import**

**Result:**
- ✅ All endpoints auto-created
- ✅ Request examples pre-filled
- ✅ Response schemas defined
- ✅ Error examples included

---

### Option 2: View in Swagger UI (Local)

**Steps:**
1. Open terminal in `docs/` folder:
   ```bash
   cd docs
   python3 -m http.server 8080
   ```

2. Open browser:
   ```
   http://localhost:8080/swagger-ui.html
   ```

**Result:**
- ✅ Interactive API documentation
- ✅ Try it out feature
- ✅ Request/response examples
- ✅ Schema definitions

---

### Option 3: Import to API Gateway

**For AWS deployment:**

```bash
# Deploy your lambda
serverless deploy

# Import OpenAPI spec to API Gateway
aws apigateway import-rest-api \
  --body file://docs/lambda-openapi-spec.yml \
  --parameters endpointConfigurationTypes=REGIONAL
```

---

### Option 4: VS Code Extension

**Install:** REST Client or Thunder Client

**Usage:**
1. Open `lambda-openapi-spec.yml`
2. Extension will auto-detect endpoints
3. Send requests directly from VS Code

---

## 📝 Endpoints Documented

### POST /payment
Process payment with encryption control

**Request:**
```json
{
  "encryption": true,
  "paymentData": {
    "amount": 5000,
    "currency": "INR",
    "userId": "user123"
  }
}
```

**Success Response (200):**
```json
{
  "success": true,
  "encryption": true,
  "result": {
    "transactionId": "TXN-123",
    "status": "PROCESSED"
  }
}
```

**Error Response (400):**
```json
{
  "type": "urn:doneplatform:doneb:error:api-validation",
  "title": "API - PositivePayIssues - Validation failed",
  "status": 400,
  "details": [
    {
      "code": "DONEB-01001",
      "message": "Amount must be positive",
      "field": "paymentData.amount"
    }
  ]
}
```

---

### POST /token
Process payment with JOSE encryption (internal)

**Request:**
```json
{
  "paymentData": {
    "amount": 5000,
    "currency": "INR",
    "userId": "user123"
  }
}
```

---

## 🔍 Error Codes Reference

| Code | Meaning |
|---|---|
| `DONEB-01001` | Amount must be positive |
| `DONEB-02001` | Invalid currency format |
| `DONEB-03001` | User ID missing |
| `DONEB-80020` | Service unavailable |
| `SYS-00902` | Business rule failure |
| `AUTH-40101` | Token expired |

---

## 🎯 FIS Error Types

| URN | HTTP | Description |
|---|---|---|
| `urn:...error:api-validation` | 400 | Invalid/missing fields |
| `urn:...error:system-validation` | 422 | Business rule failure |
| `urn:...error:technical` | 503 | Service down |
| `urn:...error:authentication` | 401 | Auth failed |

---

## 💡 Tips

### Postman Collection Generation
After import, you can:
- Generate code snippets (cURL, JavaScript, Python)
- Create test suites
- Set up environment variables
- Share collection with team

### Swagger UI Features
- **Try it out**: Execute requests directly
- **Schemas**: View data structures
- **Examples**: Multiple request/response examples
- **Download**: Export OpenAPI spec

### VS Code Integration
```bash
# Install REST Client extension
code --install-extension humao.rest-client

# Create requests.http file with endpoints
```

---

## 📚 Additional Resources

- [OpenAPI Specification](https://swagger.io/specification/)
- [Postman Documentation](https://learning.postman.com/docs/getting-started/importing-and-exporting-data/)
- [Swagger Editor](https://editor.swagger.io/) - Online validator

---

## 🔄 Updating the Spec

When you add new endpoints or modify schemas:

1. Edit `lambda-openapi-spec.yml`
2. Validate using Swagger Editor
3. Re-import to Postman
4. Commit changes to version control

---

## ✅ Validation

Check if spec is valid:

```bash
# Using swagger-cli
npm install -g @apidevtools/swagger-cli
swagger-cli validate docs/lambda-openapi-spec.yml

# Or use online validator
# https://editor.swagger.io/
```

---

## 📞 Support

For API questions or issues:
- Check error code reference above
- Review request/response examples
- Validate your JSON schema
- Check FIS error type mappings
