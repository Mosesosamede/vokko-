# Vokko Marketplace API Contract

> **Auto-generated directly from the NestJS + TypeScript backend code.** Regenerate anytime via `npm run contract:generate`.

## 1. Base URL & Namespaces

- **Local Base URL**: `http://localhost:3000` (configured via `API_BASE_URL` in production)
- **Customer API**: `/api/v1/customer/*`
- **Provider API**: `/api/v1/provider/*`
- **Admin API**: `/api/v1/admin/*`
- **Webhooks**: `/api/v1/webhooks/*`
- **Live Contract JSON**: `GET /api/v1/contract`
- **Live TypeScript Interfaces**: `GET /api/v1/contract/types`
- **Swagger UI / OpenAPI JSON**: `/api/docs` & `/api/docs-json`

## 2. Authentication Requirements

- Protected routes enforce `AppwriteAuthGuard` + `RolesGuard` using `Authorization: Bearer <appwrite_jwt>`.
- Roles are resolved authoritatively server-side from Appwrite `user_accounts` (`customer`, `individual_provider`, `company_provider`, `admin`).
- Public routes are explicitly marked with `@Public()`.
- Webhook routes verify HMAC-SHA256 signatures via `x-korapay-signature` / `x-logistics-signature`.

## 3. Global Error Response Schema (`ApiErrorResponse`)

All HTTP errors (`400`, `401`, `403`, `404`, `409`, `429`, `500`) are formatted by `GlobalHttpExceptionFilter`:

```json
{
  "type": "object",
  "required": [
    "success",
    "statusCode",
    "errorCode",
    "message",
    "path",
    "timestamp"
  ],
  "properties": {
    "success": {
      "type": "boolean",
      "enum": [
        false
      ],
      "example": false
    },
    "statusCode": {
      "type": "integer",
      "example": 400
    },
    "errorCode": {
      "type": "string",
      "example": "Bad Request"
    },
    "message": {
      "oneOf": [
        {
          "type": "string"
        },
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      ],
      "example": [
        "Validation failed for request payload"
      ]
    },
    "path": {
      "type": "string",
      "example": "/api/v1/customer/orders"
    },
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "example": "2026-11-29T12:00:00.000Z"
    }
  }
}
```

## 4. Endpoints (150 Total)

### `GET /api/v1/health`

Backend health check and integration configuration readiness (no secrets exposed)

- **Auth**: `public`
- **Handler**: `HealthController.getHealth`
- **TypeScript Response Type**: `GETHealthResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string"
    },
    "service": {
      "type": "string"
    },
    "version": {
      "type": "string"
    },
    "timestamp": {
      "type": "string"
    },
    "integrations": {
      "type": "object",
      "properties": {
        "appwrite": {
          "type": "string",
          "enum": [
            "configured",
            "not_configured"
          ],
          "example": "configured"
        },
        "firebaseMessaging": {
          "type": "string",
          "enum": [
            "configured",
            "not_configured"
          ],
          "example": "configured"
        },
        "paymentGateway": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            },
            "mode": {
              "type": "string",
              "enum": [
                "test",
                "live"
              ],
              "example": "test"
            }
          },
          "required": [
            "state",
            "provider",
            "mode"
          ]
        },
        "logistics": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "state",
            "provider"
          ]
        },
        "geocoding": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "state",
            "provider"
          ]
        },
        "sms": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "state",
            "provider"
          ]
        }
      },
      "required": [
        "appwrite",
        "firebaseMessaging",
        "paymentGateway",
        "logistics",
        "geocoding",
        "sms"
      ]
    },
    "realtime": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string"
        },
        "transport": {
          "type": "string"
        },
        "databaseId": {
          "type": "string",
          "nullable": true
        },
        "databaseName": {
          "type": "string"
        },
        "channels": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "rowSecurityEnforced": {
          "type": "boolean"
        }
      },
      "required": [
        "status",
        "transport",
        "databaseId",
        "databaseName",
        "channels",
        "rowSecurityEnforced"
      ]
    },
    "storage": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string"
        },
        "endpoint": {
          "type": "string",
          "nullable": true
        },
        "buckets": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "public": {
                "type": "boolean"
              },
              "maxSizeBytes": {
                "type": "number"
              },
              "allowedMimes": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            },
            "required": [
              "id",
              "name",
              "public",
              "maxSizeBytes",
              "allowedMimes"
            ]
          }
        }
      },
      "required": [
        "status",
        "endpoint",
        "buckets"
      ]
    }
  },
  "required": [
    "status",
    "service",
    "version",
    "timestamp",
    "integrations",
    "realtime",
    "storage"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/health"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/health`, {
  method: 'GET',
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETHealthResponse = await response.json();
```

---

### `GET /api/v1/explorer/catalog`

Dynamically generated endpoint metadata from Swagger/OpenAPI powering the Customer, Provider, and Admin API Explorer UI

- **Auth**: `public`
- **Handler**: `HealthController.getExplorerCatalog`
- **TypeScript Response Type**: `GETExplorerCatalogResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "apiBaseUrl": {
      "type": "string"
    },
    "swaggerDocsPath": {
      "type": "string"
    },
    "openApiJsonPath": {
      "type": "string"
    },
    "namespaces": {
      "type": "object",
      "properties": {
        "customer": {
          "type": "string"
        },
        "provider": {
          "type": "string"
        },
        "admin": {
          "type": "string"
        }
      },
      "required": [
        "customer",
        "provider",
        "admin"
      ]
    },
    "counts": {
      "type": "object",
      "properties": {
        "customer": {
          "type": "number"
        },
        "provider": {
          "type": "number"
        },
        "admin": {
          "type": "number"
        },
        "total": {
          "type": "number"
        }
      },
      "required": [
        "customer",
        "provider",
        "admin",
        "total"
      ]
    },
    "integrations": {
      "type": "object",
      "properties": {
        "appwrite": {
          "type": "string",
          "enum": [
            "configured",
            "not_configured"
          ],
          "example": "configured"
        },
        "firebaseMessaging": {
          "type": "string",
          "enum": [
            "configured",
            "not_configured"
          ],
          "example": "configured"
        },
        "paymentGateway": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            },
            "mode": {
              "type": "string",
              "enum": [
                "test",
                "live"
              ],
              "example": "test"
            }
          },
          "required": [
            "state",
            "provider",
            "mode"
          ]
        },
        "logistics": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "state",
            "provider"
          ]
        },
        "geocoding": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "state",
            "provider"
          ]
        },
        "sms": {
          "type": "object",
          "properties": {
            "state": {
              "type": "string",
              "enum": [
                "configured",
                "not_configured"
              ],
              "example": "configured"
            },
            "provider": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "state",
            "provider"
          ]
        }
      },
      "required": [
        "appwrite",
        "firebaseMessaging",
        "paymentGateway",
        "logistics",
        "geocoding",
        "sms"
      ]
    },
    "endpoints": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "audience": {
            "type": "string",
            "enum": [
              "customer",
              "provider",
              "admin"
            ],
            "example": "customer"
          },
          "group": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "method": {
            "type": "string",
            "enum": [
              "GET",
              "POST",
              "PATCH",
              "PUT",
              "DELETE"
            ],
            "example": "GET"
          },
          "path": {
            "type": "string"
          },
          "description": {
            "type": "string"
          },
          "authRequired": {
            "type": "boolean"
          },
          "permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "requiredHeaders": {
            "type": "object",
            "additionalProperties": {
              "type": "string"
            }
          },
          "queryParams": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "name": {
                  "type": "string"
                },
                "type": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean"
                },
                "description": {
                  "type": "string"
                },
                "example": {}
              },
              "required": [
                "name",
                "type",
                "required",
                "description"
              ]
            }
          },
          "requestBody": {
            "type": "object",
            "additionalProperties": {},
            "nullable": true
          },
          "exampleResponse": {
            "oneOf": [
              {
                "type": "object",
                "additionalProperties": {}
              },
              {
                "type": "array",
                "items": {}
              }
            ]
          },
          "requestSchema": {
            "type": "object",
            "additionalProperties": {},
            "nullable": true
          },
          "successResponseSchema": {
            "type": "object",
            "additionalProperties": {}
          },
          "errorResponses": {
            "type": "object",
            "additionalProperties": {}
          },
          "exampleCalls": {
            "type": "object",
            "properties": {
              "curl": {
                "type": "string"
              },
              "fetch": {
                "type": "string"
              }
            },
            "required": [
              "curl",
              "fetch"
            ]
          }
        },
        "required": [
          "id",
          "audience",
          "group",
          "name",
          "method",
          "path",
          "description",
          "authRequired",
          "permissions",
          "requiredHeaders",
          "queryParams",
          "requestBody",
          "exampleResponse"
        ]
      }
    }
  },
  "required": [
    "apiBaseUrl",
    "swaggerDocsPath",
    "openApiJsonPath",
    "namespaces",
    "counts",
    "integrations",
    "endpoints"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/explorer/catalog"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/explorer/catalog`, {
  method: 'GET',
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETExplorerCatalogResponse = await response.json();
```

---

### `GET /api/v1/contract`

Full machine-readable API contract (Base URL, auth, query/path params, request/response/error JSON schemas, and example calls) generated directly from backend code

- **Auth**: `public`
- **Handler**: `HealthController.getApiContract`
- **TypeScript Response Type**: `GETContractResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "additionalProperties": {}
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/contract"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/contract`, {
  method: 'GET',
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETContractResponse = await response.json();
```

---

### `GET /api/v1/contract/types`

Downloadable zero-drift TypeScript interfaces, enums, DTOs, and endpoint response types generated directly from backend code

- **Auth**: `public`
- **Handler**: `HealthController.getApiContractTypes`
- **TypeScript Response Type**: `GETContractTypesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "string"
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/contract/types"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/contract/types`, {
  method: 'GET',
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETContractTypesResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/register`

Register a new customer account via Appwrite Auth

- **Auth**: `public`
- **Handler**: `CustomerAuthController.register`
- **TypeScript Response Type**: `POSTCustomerAuthRegisterResponse`

**Request JSON Schema (CustomerRegisterDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "password": {
      "type": "string",
      "minLength": 8,
      "example": "Str0ngPass!2026"
    },
    "firstName": {
      "type": "string",
      "example": "Ada"
    },
    "lastName": {
      "type": "string",
      "example": "Okafor"
    },
    "phone": {
      "type": "string",
      "example": "+2348012345678"
    }
  },
  "required": [
    "email",
    "password",
    "firstName",
    "lastName"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "userId": {
      "type": "string"
    },
    "email": {
      "type": "string"
    },
    "role": {
      "type": "string",
      "enum": [
        "customer",
        "individual_provider",
        "company_provider",
        "admin"
      ],
      "example": "customer"
    },
    "emailVerificationRequired": {
      "type": "boolean"
    }
  },
  "required": [
    "userId",
    "email",
    "role",
    "emailVerificationRequired"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","password":"Str0ngPass!2026","firstName":"Ada","lastName":"Okafor","phone":"+2348012345678"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/register`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "password": "Str0ngPass!2026",
    "firstName": "Ada",
    "lastName": "Okafor",
    "phone": "+2348012345678"
  } satisfies CustomerRegisterDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthRegisterResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/login`

Authenticate a customer account and return session tokens

- **Auth**: `public`
- **Handler**: `CustomerAuthController.login`
- **TypeScript Response Type**: `POSTCustomerAuthLoginResponse`

**Request JSON Schema (LoginDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "password": {
      "type": "string",
      "example": "Str0ngPass!2026"
    }
  },
  "required": [
    "email",
    "password"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "accessToken": {
      "type": "string"
    },
    "refreshToken": {
      "type": "string"
    },
    "expiresAt": {
      "type": "string"
    },
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "email": {},
        "role": {
          "type": "string",
          "enum": [
            "customer",
            "individual_provider",
            "company_provider",
            "admin"
          ],
          "example": "customer"
        },
        "accountStatus": {},
        "emailVerified": {
          "type": "boolean"
        },
        "phoneVerified": {
          "type": "boolean"
        }
      },
      "required": [
        "id",
        "email",
        "role",
        "accountStatus",
        "emailVerified",
        "phoneVerified"
      ]
    }
  },
  "required": [
    "accessToken",
    "refreshToken",
    "expiresAt",
    "user"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","password":"Str0ngPass!2026"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/login`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "password": "Str0ngPass!2026"
  } satisfies LoginDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthLoginResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/refresh`

Refresh customer access token using refresh token

- **Auth**: `public`
- **Handler**: `CustomerAuthController.refresh`
- **TypeScript Response Type**: `POSTCustomerAuthRefreshResponse`

**Request JSON Schema (RefreshSessionDto):**
```json
{
  "type": "object",
  "properties": {
    "refreshToken": {
      "type": "string",
      "example": "appwrite-refresh-token"
    }
  },
  "required": [
    "refreshToken"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "accessToken": {
      "type": "string"
    },
    "refreshToken": {
      "type": "string"
    },
    "expiresAt": {
      "type": "string"
    }
  },
  "required": [
    "accessToken",
    "refreshToken",
    "expiresAt"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/refresh" \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"appwrite-refresh-token"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/refresh`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "refreshToken": "appwrite-refresh-token"
  } satisfies RefreshSessionDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthRefreshResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/verify-email`

Verify customer email OTP token

- **Auth**: `public`
- **Handler**: `CustomerAuthController.verifyEmail`
- **TypeScript Response Type**: `POSTCustomerAuthVerifyEmailResponse`

**Request JSON Schema (VerifyEmailOtpDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "token": {
      "type": "string",
      "example": "123456"
    }
  },
  "required": [
    "email",
    "token"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "emailVerified": {
      "type": "boolean"
    },
    "userId": {
      "type": "string"
    }
  },
  "required": [
    "emailVerified",
    "userId"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/verify-email" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","token":"123456"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/verify-email`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "token": "123456"
  } satisfies VerifyEmailOtpDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthVerifyEmailResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/verify-phone`

Verify customer phone OTP token

- **Auth**: `public`
- **Handler**: `CustomerAuthController.verifyPhone`
- **TypeScript Response Type**: `POSTCustomerAuthVerifyPhoneResponse`

**Request JSON Schema (VerifyPhoneOtpDto):**
```json
{
  "type": "object",
  "properties": {
    "phone": {
      "type": "string",
      "example": "+2348012345678"
    },
    "token": {
      "type": "string",
      "example": "123456"
    }
  },
  "required": [
    "phone",
    "token"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "phoneVerified": {
      "type": "boolean"
    },
    "userId": {
      "type": "string"
    }
  },
  "required": [
    "phoneVerified",
    "userId"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/verify-phone" \
  -H "Content-Type: application/json" \
  -d '{"phone":"+2348012345678","token":"123456"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/verify-phone`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "phone": "+2348012345678",
    "token": "123456"
  } satisfies VerifyPhoneOtpDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthVerifyPhoneResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/forgot-password`

Send password reset link to customer email

- **Auth**: `public`
- **Handler**: `CustomerAuthController.forgotPassword`
- **TypeScript Response Type**: `POSTCustomerAuthForgotPasswordResponse`

**Request JSON Schema (ForgotPasswordDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "redirectTo": {
      "type": "string",
      "example": "https://app.vokko.ng/reset-password"
    }
  },
  "required": [
    "email"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "sent": {
      "type": "boolean"
    },
    "message": {
      "type": "string"
    }
  },
  "required": [
    "sent",
    "message"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/forgot-password" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","redirectTo":"https://app.vokko.ng/reset-password"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/forgot-password`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "redirectTo": "https://app.vokko.ng/reset-password"
  } satisfies ForgotPasswordDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthForgotPasswordResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/reset-password`

Reset authenticated customer password

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerAuthController.resetPassword`
- **TypeScript Response Type**: `POSTCustomerAuthResetPasswordResponse`

**Request JSON Schema (ResetPasswordDto):**
```json
{
  "type": "object",
  "properties": {
    "newPassword": {
      "type": "string",
      "minLength": 8,
      "example": "NewStr0ngPass!2026"
    }
  },
  "required": [
    "newPassword"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "passwordUpdated": {
      "type": "boolean"
    }
  },
  "required": [
    "passwordUpdated"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/reset-password" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"newPassword":"NewStr0ngPass!2026"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/reset-password`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "newPassword": "NewStr0ngPass!2026"
  } satisfies ResetPasswordDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthResetPasswordResponse = await response.json();
```

---

### `POST /api/v1/customer/auth/logout`

Invalidate customer session across devices

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerAuthController.logout`
- **TypeScript Response Type**: `POSTCustomerAuthLogoutResponse`

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "loggedOut": {
      "type": "boolean"
    }
  },
  "required": [
    "loggedOut"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/auth/logout" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/logout`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAuthLogoutResponse = await response.json();
```

---

### `GET /api/v1/customer/auth/me`

Retrieve authenticated customer account identity and verification status

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerAuthController.me`
- **TypeScript Response Type**: `GETCustomerAuthMeResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "email": {},
    "phone": {
      "nullable": true
    },
    "role": {},
    "account_status": {},
    "email_verified": {
      "type": "boolean"
    },
    "phone_verified": {
      "type": "boolean"
    },
    "last_login_at": {
      "nullable": true
    },
    "created_at": {
      "type": "string"
    }
  },
  "required": [
    "id",
    "email",
    "phone",
    "role",
    "account_status",
    "email_verified",
    "phone_verified",
    "last_login_at",
    "created_at"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/auth/me" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/auth/me`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerAuthMeResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/register`

Register an individual professional or company service provider

- **Auth**: `public`
- **Handler**: `ProviderAuthController.register`
- **TypeScript Response Type**: `POSTProviderAuthRegisterResponse`

**Request JSON Schema (ProviderRegisterDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "sparkle.clean@example.com"
    },
    "password": {
      "type": "string",
      "minLength": 8,
      "example": "Str0ngPass!2026"
    },
    "providerType": {
      "type": "string",
      "enum": [
        "individual",
        "company"
      ],
      "example": "company"
    },
    "displayName": {
      "type": "string",
      "example": "Sparkle Clean Pro Ltd"
    },
    "publicBrandName": {
      "type": "string",
      "example": "Sparkle Clean"
    },
    "contactPhone": {
      "type": "string",
      "example": "+2348098765432"
    },
    "baseLatitude": {
      "type": "number",
      "example": 6.5244
    },
    "baseLongitude": {
      "type": "number",
      "example": 3.3792
    }
  },
  "required": [
    "email",
    "password",
    "providerType",
    "displayName",
    "publicBrandName"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "userId": {
      "type": "string"
    },
    "email": {
      "type": "string"
    },
    "role": {
      "type": "string",
      "enum": [
        "customer",
        "individual_provider",
        "company_provider",
        "admin"
      ],
      "example": "customer"
    },
    "providerType": {
      "type": "string",
      "enum": [
        "individual",
        "company"
      ],
      "example": "individual"
    },
    "emailVerificationRequired": {
      "type": "boolean"
    }
  },
  "required": [
    "userId",
    "email",
    "role",
    "providerType",
    "emailVerificationRequired"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"sparkle.clean@example.com","password":"Str0ngPass!2026","providerType":"company","displayName":"Sparkle Clean Pro Ltd","publicBrandName":"Sparkle Clean","contactPhone":"+2348098765432","baseLatitude":6.5244,"baseLongitude":3.3792}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/register`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "sparkle.clean@example.com",
    "password": "Str0ngPass!2026",
    "providerType": "company",
    "displayName": "Sparkle Clean Pro Ltd",
    "publicBrandName": "Sparkle Clean",
    "contactPhone": "+2348098765432",
    "baseLatitude": 6.5244,
    "baseLongitude": 3.3792
  } satisfies ProviderRegisterDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthRegisterResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/login`

Authenticate a provider account and return session tokens

- **Auth**: `public`
- **Handler**: `ProviderAuthController.login`
- **TypeScript Response Type**: `POSTProviderAuthLoginResponse`

**Request JSON Schema (LoginDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "password": {
      "type": "string",
      "example": "Str0ngPass!2026"
    }
  },
  "required": [
    "email",
    "password"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "accessToken": {
      "type": "string"
    },
    "refreshToken": {
      "type": "string"
    },
    "expiresAt": {
      "type": "string"
    },
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "email": {},
        "role": {
          "type": "string",
          "enum": [
            "customer",
            "individual_provider",
            "company_provider",
            "admin"
          ],
          "example": "customer"
        },
        "accountStatus": {},
        "emailVerified": {
          "type": "boolean"
        },
        "phoneVerified": {
          "type": "boolean"
        }
      },
      "required": [
        "id",
        "email",
        "role",
        "accountStatus",
        "emailVerified",
        "phoneVerified"
      ]
    }
  },
  "required": [
    "accessToken",
    "refreshToken",
    "expiresAt",
    "user"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","password":"Str0ngPass!2026"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/login`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "password": "Str0ngPass!2026"
  } satisfies LoginDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthLoginResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/refresh`

Refresh provider access token

- **Auth**: `public`
- **Handler**: `ProviderAuthController.refresh`
- **TypeScript Response Type**: `POSTProviderAuthRefreshResponse`

**Request JSON Schema (RefreshSessionDto):**
```json
{
  "type": "object",
  "properties": {
    "refreshToken": {
      "type": "string",
      "example": "appwrite-refresh-token"
    }
  },
  "required": [
    "refreshToken"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "accessToken": {
      "type": "string"
    },
    "refreshToken": {
      "type": "string"
    },
    "expiresAt": {
      "type": "string"
    }
  },
  "required": [
    "accessToken",
    "refreshToken",
    "expiresAt"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/refresh" \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"appwrite-refresh-token"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/refresh`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "refreshToken": "appwrite-refresh-token"
  } satisfies RefreshSessionDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthRefreshResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/verify-email`

Verify provider email OTP token

- **Auth**: `public`
- **Handler**: `ProviderAuthController.verifyEmail`
- **TypeScript Response Type**: `POSTProviderAuthVerifyEmailResponse`

**Request JSON Schema (VerifyEmailOtpDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "token": {
      "type": "string",
      "example": "123456"
    }
  },
  "required": [
    "email",
    "token"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "emailVerified": {
      "type": "boolean"
    },
    "userId": {
      "type": "string"
    }
  },
  "required": [
    "emailVerified",
    "userId"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/verify-email" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","token":"123456"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/verify-email`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "token": "123456"
  } satisfies VerifyEmailOtpDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthVerifyEmailResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/verify-phone`

Verify provider phone OTP token

- **Auth**: `public`
- **Handler**: `ProviderAuthController.verifyPhone`
- **TypeScript Response Type**: `POSTProviderAuthVerifyPhoneResponse`

**Request JSON Schema (VerifyPhoneOtpDto):**
```json
{
  "type": "object",
  "properties": {
    "phone": {
      "type": "string",
      "example": "+2348012345678"
    },
    "token": {
      "type": "string",
      "example": "123456"
    }
  },
  "required": [
    "phone",
    "token"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "phoneVerified": {
      "type": "boolean"
    },
    "userId": {
      "type": "string"
    }
  },
  "required": [
    "phoneVerified",
    "userId"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/verify-phone" \
  -H "Content-Type: application/json" \
  -d '{"phone":"+2348012345678","token":"123456"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/verify-phone`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "phone": "+2348012345678",
    "token": "123456"
  } satisfies VerifyPhoneOtpDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthVerifyPhoneResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/forgot-password`

Send password reset link to provider email

- **Auth**: `public`
- **Handler**: `ProviderAuthController.forgotPassword`
- **TypeScript Response Type**: `POSTProviderAuthForgotPasswordResponse`

**Request JSON Schema (ForgotPasswordDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "redirectTo": {
      "type": "string",
      "example": "https://app.vokko.ng/reset-password"
    }
  },
  "required": [
    "email"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "sent": {
      "type": "boolean"
    },
    "message": {
      "type": "string"
    }
  },
  "required": [
    "sent",
    "message"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/forgot-password" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","redirectTo":"https://app.vokko.ng/reset-password"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/forgot-password`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "redirectTo": "https://app.vokko.ng/reset-password"
  } satisfies ForgotPasswordDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthForgotPasswordResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/reset-password`

Reset authenticated provider password

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderAuthController.resetPassword`
- **TypeScript Response Type**: `POSTProviderAuthResetPasswordResponse`

**Request JSON Schema (ResetPasswordDto):**
```json
{
  "type": "object",
  "properties": {
    "newPassword": {
      "type": "string",
      "minLength": 8,
      "example": "NewStr0ngPass!2026"
    }
  },
  "required": [
    "newPassword"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "passwordUpdated": {
      "type": "boolean"
    }
  },
  "required": [
    "passwordUpdated"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/reset-password" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"newPassword":"NewStr0ngPass!2026"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/reset-password`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "newPassword": "NewStr0ngPass!2026"
  } satisfies ResetPasswordDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthResetPasswordResponse = await response.json();
```

---

### `POST /api/v1/provider/auth/logout`

Invalidate provider session

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderAuthController.logout`
- **TypeScript Response Type**: `POSTProviderAuthLogoutResponse`

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "loggedOut": {
      "type": "boolean"
    }
  },
  "required": [
    "loggedOut"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/auth/logout" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/logout`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderAuthLogoutResponse = await response.json();
```

---

### `GET /api/v1/provider/auth/me`

Retrieve authenticated provider account identity and status

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderAuthController.me`
- **TypeScript Response Type**: `GETProviderAuthMeResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "email": {},
    "phone": {
      "nullable": true
    },
    "role": {},
    "account_status": {},
    "email_verified": {
      "type": "boolean"
    },
    "phone_verified": {
      "type": "boolean"
    },
    "last_login_at": {
      "nullable": true
    },
    "created_at": {
      "type": "string"
    }
  },
  "required": [
    "id",
    "email",
    "phone",
    "role",
    "account_status",
    "email_verified",
    "phone_verified",
    "last_login_at",
    "created_at"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/auth/me" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/auth/me`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderAuthMeResponse = await response.json();
```

---

### `POST /api/v1/admin/auth/login`

Authenticate an administrator account

- **Auth**: `public`
- **Handler**: `AdminAuthController.login`
- **TypeScript Response Type**: `POSTAdminAuthLoginResponse`

**Request JSON Schema (LoginDto):**
```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "example": "ada.okafor@example.com"
    },
    "password": {
      "type": "string",
      "example": "Str0ngPass!2026"
    }
  },
  "required": [
    "email",
    "password"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "accessToken": {
      "type": "string"
    },
    "refreshToken": {
      "type": "string"
    },
    "expiresAt": {
      "type": "string"
    },
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "email": {},
        "role": {
          "type": "string",
          "enum": [
            "customer",
            "individual_provider",
            "company_provider",
            "admin"
          ],
          "example": "customer"
        },
        "accountStatus": {},
        "emailVerified": {
          "type": "boolean"
        },
        "phoneVerified": {
          "type": "boolean"
        }
      },
      "required": [
        "id",
        "email",
        "role",
        "accountStatus",
        "emailVerified",
        "phoneVerified"
      ]
    }
  },
  "required": [
    "accessToken",
    "refreshToken",
    "expiresAt",
    "user"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"ada.okafor@example.com","password":"Str0ngPass!2026"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/auth/login`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "email": "ada.okafor@example.com",
    "password": "Str0ngPass!2026"
  } satisfies LoginDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminAuthLoginResponse = await response.json();
```

---

### `GET /api/v1/admin/auth/me`

Retrieve authenticated administrator account details

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminAuthController.me`
- **TypeScript Response Type**: `GETAdminAuthMeResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "email": {},
    "phone": {
      "nullable": true
    },
    "role": {},
    "account_status": {},
    "email_verified": {
      "type": "boolean"
    },
    "phone_verified": {
      "type": "boolean"
    },
    "last_login_at": {
      "nullable": true
    },
    "created_at": {
      "type": "string"
    }
  },
  "required": [
    "id",
    "email",
    "phone",
    "role",
    "account_status",
    "email_verified",
    "phone_verified",
    "last_login_at",
    "created_at"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/auth/me" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/auth/me`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminAuthMeResponse = await response.json();
```

---

### `GET /api/v1/customer/wallet`

Get customer available and reserved wallet balances in integer kobo

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerWalletController.getBalance`
- **TypeScript Response Type**: `GETCustomerWalletResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "user_id": {},
    "currency": {},
    "available_balance_kobo": {
      "type": "number"
    },
    "reserved_balance_kobo": {
      "type": "number"
    },
    "total_earned_kobo": {
      "type": "number"
    },
    "status": {},
    "updated_at": {
      "type": "string"
    }
  },
  "required": [
    "id",
    "user_id",
    "currency",
    "available_balance_kobo",
    "reserved_balance_kobo",
    "total_earned_kobo",
    "status",
    "updated_at"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/wallet" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/wallet`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerWalletResponse = await response.json();
```

---

### `GET /api/v1/customer/wallet/transactions`

List customer wallet transactions and double-entry ledger lines

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerWalletController.listTransactions`
- **TypeScript Response Type**: `GETCustomerWalletTransactionsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "ledger_entries": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "ledger_entries",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/wallet/transactions" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/wallet/transactions`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerWalletTransactionsResponse = await response.json();
```

---

### `GET /api/v1/customer/wallet/refunds`

List refunds credited to customer wallet

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerWalletController.listRefunds`
- **TypeScript Response Type**: `GETCustomerWalletRefundsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/wallet/refunds" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/wallet/refunds`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerWalletRefundsResponse = await response.json();
```

---

### `GET /api/v1/provider/earnings`

View provider wallet balance and per-booking earnings (on_hold, frozen_dispute, available, paid)

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.getEarnings`
- **TypeScript Response Type**: `GETProviderEarningsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "wallet": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "user_id": {},
        "currency": {},
        "available_balance_kobo": {
          "type": "number"
        },
        "reserved_balance_kobo": {
          "type": "number"
        },
        "total_earned_kobo": {
          "type": "number"
        },
        "status": {},
        "updated_at": {
          "type": "string"
        }
      },
      "required": [
        "id",
        "user_id",
        "currency",
        "available_balance_kobo",
        "reserved_balance_kobo",
        "total_earned_kobo",
        "status",
        "updated_at"
      ]
    },
    "earnings": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "id",
          "$id"
        ]
      }
    }
  },
  "required": [
    "wallet",
    "earnings"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/earnings" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/earnings`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderEarningsResponse = await response.json();
```

---

### `GET /api/v1/provider/settlements`

View provider settlement batches and payout records

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.getSettlements`
- **TypeScript Response Type**: `GETProviderSettlementsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "payouts": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "payouts",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/settlements" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/settlements`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderSettlementsResponse = await response.json();
```

---

### `GET /api/v1/provider/payouts/banks`

List supported payout banks from Kora bank directory

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.listBanks`
- **Query Parameters**:
  - `countryCode` (`string`, optional): Query filter
- **TypeScript Response Type**: `GETProviderPayoutsBanksResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "slug": {
        "type": "string"
      },
      "code": {
        "type": "string"
      },
      "country": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "slug",
      "code"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/payouts/banks?countryCode=NG" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/payouts/banks?countryCode=NG`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderPayoutsBanksResponse = await response.json();
```

---

### `POST /api/v1/provider/payouts/resolve-bank`

Verify a Nigerian bank account name against Kora before saving or withdrawing

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.resolveBank`
- **TypeScript Response Type**: `POSTProviderPayoutsResolveBankResponse`

**Request JSON Schema (ResolveBankAccountDto):**
```json
{
  "type": "object",
  "properties": {
    "bankCode": {
      "type": "string",
      "example": "058"
    },
    "accountNumber": {
      "type": "string",
      "example": "0123456789"
    }
  },
  "required": [
    "bankCode",
    "accountNumber"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "bankCode": {
      "type": "string"
    },
    "accountNumber": {
      "type": "string"
    },
    "accountName": {
      "type": "string"
    }
  },
  "required": [
    "bankCode",
    "accountNumber",
    "accountName"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/payouts/resolve-bank" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bankCode":"058","accountNumber":"0123456789"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/payouts/resolve-bank`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bankCode": "058",
    "accountNumber": "0123456789"
  } satisfies ResolveBankAccountDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderPayoutsResolveBankResponse = await response.json();
```

---

### `GET /api/v1/provider/payouts`

List provider bank payout transfer attempts and statuses

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.listPayouts`
- **TypeScript Response Type**: `GETProviderPayoutsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/payouts" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/payouts`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderPayoutsResponse = await response.json();
```

---

### `POST /api/v1/provider/payouts/withdraw`

Initiate an idempotent Kora bank payout for matured provider earnings past the 24h hold window

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.withdraw`
- **TypeScript Response Type**: `POSTProviderPayoutsWithdrawResponse`

**Request JSON Schema (InitiateProviderPayoutDto):**
```json
{
  "type": "object",
  "properties": {
    "earningId": {
      "type": "string",
      "description": "Specific provider_earnings row ID to pay out; omits to pay next matured earning(s)"
    },
    "amountKobo": {
      "type": "number",
      "description": "Optional explicit payout amount in integer kobo (defaults to matured available amount)",
      "example": 153000
    },
    "idempotencyKey": {
      "type": "string",
      "example": "idem-payout-20261127-001"
    },
    "bankCode": {
      "type": "string",
      "example": "058"
    },
    "accountNumber": {
      "type": "string",
      "example": "0123456789"
    },
    "accountName": {
      "type": "string",
      "example": "Sparkle Clean Pro Ltd"
    },
    "narration": {
      "type": "string",
      "example": "Vokko provider earnings payout"
    }
  },
  "required": [
    "idempotencyKey"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "idempotentReplay": {
          "type": "boolean"
        },
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "null"
        }
      },
      "required": [
        "idempotentReplay",
        "payout"
      ]
    },
    {
      "type": "object",
      "properties": {
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "object",
          "properties": {
            "reference": {
              "type": "string"
            },
            "externalTransferRef": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "paid",
                "failed",
                "processing"
              ],
              "example": "paid"
            },
            "feeKobo": {
              "type": "number"
            },
            "failureReason": {
              "type": "string"
            },
            "rawPayload": {
              "type": "object",
              "additionalProperties": {}
            }
          },
          "required": [
            "reference",
            "externalTransferRef",
            "status",
            "feeKobo",
            "rawPayload"
          ]
        },
        "idempotentReplay": {
          "type": "null"
        }
      },
      "required": [
        "payout",
        "gatewayResult"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/payouts/withdraw" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"earningId":"vokko_6b07_001","amountKobo":153000,"idempotencyKey":"idem-payout-20261127-001","bankCode":"058","accountNumber":"0123456789","accountName":"Sparkle Clean Pro Ltd","narration":"Vokko provider earnings payout"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/payouts/withdraw`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "earningId": "vokko_6b07_001",
    "amountKobo": 153000,
    "idempotencyKey": "idem-payout-20261127-001",
    "bankCode": "058",
    "accountNumber": "0123456789",
    "accountName": "Sparkle Clean Pro Ltd",
    "narration": "Vokko provider earnings payout"
  } satisfies InitiateProviderPayoutDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderPayoutsWithdrawResponse = await response.json();
```

---

### `GET /api/v1/provider/payouts/verify/:reference`

Reconcile an in-flight provider payout against Kora transfer verification

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.verifyPayout`
- **Path Parameters**: `reference`
- **TypeScript Response Type**: `GETProviderPayoutsVerifyReferenceResponse`

**Success Response Schema (`200`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "alreadyFinalized": {
          "type": "boolean"
        },
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "null"
        }
      },
      "required": [
        "alreadyFinalized",
        "payout"
      ]
    },
    {
      "type": "object",
      "properties": {
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "object",
          "properties": {
            "reference": {
              "type": "string"
            },
            "externalTransferRef": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "paid",
                "failed",
                "processing"
              ],
              "example": "paid"
            },
            "feeKobo": {
              "type": "number"
            },
            "failureReason": {
              "type": "string"
            },
            "rawPayload": {
              "type": "object",
              "additionalProperties": {}
            }
          },
          "required": [
            "reference",
            "externalTransferRef",
            "status",
            "feeKobo",
            "rawPayload"
          ]
        },
        "alreadyFinalized": {
          "type": "null"
        }
      },
      "required": [
        "payout",
        "gatewayResult"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/payouts/verify/reference_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/payouts/verify/reference_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderPayoutsVerifyReferenceResponse = await response.json();
```

---

### `POST /api/v1/provider/payouts/:payoutId/retry`

Safely retry a failed provider payout using a fresh idempotency key

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderEarningsController.retryPayout`
- **Path Parameters**: `payoutId`
- **TypeScript Response Type**: `POSTProviderPayoutsPayoutIdRetryResponse`

**Request JSON Schema (RetryPayoutDto):**
```json
{
  "type": "object",
  "properties": {
    "idempotencyKey": {
      "type": "string",
      "example": "idem-payout-retry-20261127-002"
    }
  },
  "required": [
    "idempotencyKey"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "idempotentReplay": {
          "type": "boolean"
        },
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "null"
        }
      },
      "required": [
        "idempotentReplay",
        "payout"
      ]
    },
    {
      "type": "object",
      "properties": {
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "object",
          "properties": {
            "reference": {
              "type": "string"
            },
            "externalTransferRef": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "paid",
                "failed",
                "processing"
              ],
              "example": "paid"
            },
            "feeKobo": {
              "type": "number"
            },
            "failureReason": {
              "type": "string"
            },
            "rawPayload": {
              "type": "object",
              "additionalProperties": {}
            }
          },
          "required": [
            "reference",
            "externalTransferRef",
            "status",
            "feeKobo",
            "rawPayload"
          ]
        },
        "idempotentReplay": {
          "type": "null"
        }
      },
      "required": [
        "payout",
        "gatewayResult"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/payouts/payoutId_01/retry" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey":"idem-payout-retry-20261127-002"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/payouts/payoutId_01/retry`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "idempotencyKey": "idem-payout-retry-20261127-002"
  } satisfies RetryPayoutDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderPayoutsPayoutIdRetryResponse = await response.json();
```

---

### `GET /api/v1/customer/profile`

Get authenticated customer profile and default address

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.getProfile`
- **TypeScript Response Type**: `GETCustomerProfileResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "default_address": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "default_address",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/profile" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/profile`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerProfileResponse = await response.json();
```

---

### `PATCH /api/v1/customer/profile`

Update customer personal info, phone, or profile photo

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.updateProfile`
- **TypeScript Response Type**: `PATCHCustomerProfileResponse`

**Request JSON Schema (UpdateCustomerProfileDto):**
```json
{
  "type": "object",
  "properties": {
    "firstName": {
      "type": "string",
      "example": "Ada"
    },
    "lastName": {
      "type": "string",
      "example": "Okafor"
    },
    "displayName": {
      "type": "string",
      "example": "Ada Okafor"
    },
    "phone": {
      "type": "string",
      "example": "+2348012345678"
    },
    "avatarUrl": {
      "type": "string",
      "example": "https://cdn.example.com/profile-images/uid/avatar.jpg"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/customer/profile" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Ada","lastName":"Okafor","displayName":"Ada Okafor","phone":"+2348012345678","avatarUrl":"https://cdn.example.com/profile-images/uid/avatar.jpg"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/profile`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "firstName": "Ada",
    "lastName": "Okafor",
    "displayName": "Ada Okafor",
    "phone": "+2348012345678",
    "avatarUrl": "https://cdn.example.com/profile-images/uid/avatar.jpg"
  } satisfies UpdateCustomerProfileDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHCustomerProfileResponse = await response.json();
```

---

### `GET /api/v1/customer/addresses`

List all saved addresses for customer

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.listAddresses`
- **TypeScript Response Type**: `GETCustomerAddressesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/addresses" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/addresses`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerAddressesResponse = await response.json();
```

---

### `POST /api/v1/customer/addresses`

Add a saved service/delivery address with coordinates and landmark

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.createAddress`
- **TypeScript Response Type**: `POSTCustomerAddressesResponse`

**Request JSON Schema (CreateAddressDto):**
```json
{
  "type": "object",
  "properties": {
    "label": {
      "type": "string",
      "example": "Home"
    },
    "formattedAddress": {
      "type": "string",
      "example": "14 Admiralty Way, Lekki Phase 1, Lagos"
    },
    "street": {
      "type": "string",
      "example": "14 Admiralty Way"
    },
    "city": {
      "type": "string",
      "example": "Lagos"
    },
    "state": {
      "type": "string",
      "example": "Lagos State"
    },
    "country": {
      "type": "string",
      "example": "Nigeria"
    },
    "postalCode": {
      "type": "string",
      "example": "105102"
    },
    "latitude": {
      "type": "number",
      "example": 6.4474
    },
    "longitude": {
      "type": "number",
      "example": 3.4706
    },
    "landmark": {
      "type": "string",
      "example": "Opposite Mega Chicken"
    },
    "deliveryInstructions": {
      "type": "string",
      "example": "Call on arrival at the main gate"
    },
    "locationVerificationStatus": {
      "type": "string",
      "enum": [
        "unverified",
        "geocoded",
        "pin_verified",
        "gps_verified"
      ],
      "example": "pin_verified"
    },
    "isDefault": {
      "type": "boolean",
      "example": true
    }
  },
  "required": [
    "label",
    "formattedAddress",
    "latitude",
    "longitude"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/addresses" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"label":"Home","formattedAddress":"14 Admiralty Way, Lekki Phase 1, Lagos","street":"14 Admiralty Way","city":"Lagos","state":"Lagos State","country":"Nigeria","postalCode":"105102","latitude":6.4474,"longitude":3.4706,"landmark":"Opposite Mega Chicken","deliveryInstructions":"Call on arrival at the main gate","locationVerificationStatus":"pin_verified","isDefault":true}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/addresses`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "label": "Home",
    "formattedAddress": "14 Admiralty Way, Lekki Phase 1, Lagos",
    "street": "14 Admiralty Way",
    "city": "Lagos",
    "state": "Lagos State",
    "country": "Nigeria",
    "postalCode": "105102",
    "latitude": 6.4474,
    "longitude": 3.4706,
    "landmark": "Opposite Mega Chicken",
    "deliveryInstructions": "Call on arrival at the main gate",
    "locationVerificationStatus": "pin_verified",
    "isDefault": true
  } satisfies CreateAddressDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerAddressesResponse = await response.json();
```

---

### `PATCH /api/v1/customer/addresses/:addressId`

Update a saved address or promote to default

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.updateAddress`
- **Path Parameters**: `addressId`
- **TypeScript Response Type**: `PATCHCustomerAddressesAddressIdResponse`

**Request JSON Schema (UpdateAddressDto):**
```json
{
  "type": "object",
  "properties": {
    "label": {
      "type": "string",
      "example": "Office"
    },
    "formattedAddress": {
      "type": "string"
    },
    "street": {
      "type": "string"
    },
    "city": {
      "type": "string"
    },
    "state": {
      "type": "string"
    },
    "country": {
      "type": "string"
    },
    "postalCode": {
      "type": "string"
    },
    "latitude": {
      "type": "number"
    },
    "longitude": {
      "type": "number"
    },
    "landmark": {
      "type": "string"
    },
    "deliveryInstructions": {
      "type": "string"
    },
    "locationVerificationStatus": {
      "type": "string",
      "enum": [
        "unverified",
        "geocoded",
        "pin_verified",
        "gps_verified"
      ]
    },
    "isDefault": {
      "type": "boolean"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/customer/addresses/addressId_01" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"label":"Office","formattedAddress":"string","street":"string","city":"string","state":"active","country":"string","postalCode":"string","latitude":6.4474,"longitude":3.4706,"landmark":"string","deliveryInstructions":"string","locationVerificationStatus":"unverified","isDefault":true}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/addresses/addressId_01`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "label": "Office",
    "formattedAddress": "string",
    "street": "string",
    "city": "string",
    "state": "active",
    "country": "string",
    "postalCode": "string",
    "latitude": 6.4474,
    "longitude": 3.4706,
    "landmark": "string",
    "deliveryInstructions": "string",
    "locationVerificationStatus": "unverified",
    "isDefault": true
  } satisfies UpdateAddressDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHCustomerAddressesAddressIdResponse = await response.json();
```

---

### `DELETE /api/v1/customer/addresses/:addressId`

Delete a saved customer address

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.deleteAddress`
- **Path Parameters**: `addressId`
- **TypeScript Response Type**: `DELETECustomerAddressesAddressIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "deleted": {
      "type": "boolean"
    },
    "addressId": {
      "type": "string"
    }
  },
  "required": [
    "deleted",
    "addressId"
  ]
}
```

**Example cURL Call:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/customer/addresses/addressId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/addresses/addressId_01`, {
  method: 'DELETE',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: DELETECustomerAddressesAddressIdResponse = await response.json();
```

---

### `GET /api/v1/customer/profile/booking-history`

Retrieve customer booking history summary

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomersController.bookingHistory`
- **TypeScript Response Type**: `GETCustomerProfileBookingHistoryResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "booking_reference": {},
      "status": {},
      "agreed_price_kobo": {},
      "total_reserved_kobo": {},
      "scheduled_date": {},
      "scheduled_time": {},
      "provider_id": {},
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "booking_reference",
      "status",
      "agreed_price_kobo",
      "total_reserved_kobo",
      "scheduled_date",
      "scheduled_time",
      "provider_id",
      "created_at"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/profile/booking-history" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/profile/booking-history`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerProfileBookingHistoryResponse = await response.json();
```

---

### `GET /api/v1/customer/locations/search`

Search pickup/delivery addresses via OpenStreetMap-compatible server-side geocoder

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLocationsController.search`
- **Query Parameters**:
  - `q` (`string`, required): Query filter
  - `limit` (`number`, optional): Query filter
  - `countryCodes` (`string`, optional): Query filter
- **TypeScript Response Type**: `GETCustomerLocationsSearchResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "formattedAddress": {
        "type": "string"
      },
      "street": {
        "type": "string",
        "nullable": true
      },
      "city": {
        "type": "string",
        "nullable": true
      },
      "state": {
        "type": "string",
        "nullable": true
      },
      "country": {
        "type": "string"
      },
      "postalCode": {
        "type": "string",
        "nullable": true
      },
      "latitude": {
        "type": "number"
      },
      "longitude": {
        "type": "number"
      },
      "placeId": {
        "type": "string"
      },
      "source": {
        "type": "string"
      }
    },
    "required": [
      "formattedAddress",
      "street",
      "city",
      "state",
      "country",
      "postalCode",
      "latitude",
      "longitude",
      "placeId",
      "source"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/locations/search?q=Admiralty%20Way%20Lekki&limit=6&countryCodes=ng" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/locations/search?q=Admiralty%20Way%20Lekki&limit=6&countryCodes=ng`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerLocationsSearchResponse = await response.json();
```

---

### `GET /api/v1/customer/locations/reverse`

Reverse geocode map pin or customer GPS coordinates into a structured address

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLocationsController.reverse`
- **Query Parameters**:
  - `lat` (`number`, required): Query filter
  - `lon` (`number`, required): Query filter
- **TypeScript Response Type**: `GETCustomerLocationsReverseResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "formattedAddress": {
      "type": "string"
    },
    "street": {
      "type": "string",
      "nullable": true
    },
    "city": {
      "type": "string",
      "nullable": true
    },
    "state": {
      "type": "string",
      "nullable": true
    },
    "country": {
      "type": "string"
    },
    "postalCode": {
      "type": "string",
      "nullable": true
    },
    "latitude": {
      "type": "number"
    },
    "longitude": {
      "type": "number"
    },
    "placeId": {
      "type": "string"
    },
    "source": {
      "type": "string"
    }
  },
  "required": [
    "formattedAddress",
    "street",
    "city",
    "state",
    "country",
    "postalCode",
    "latitude",
    "longitude",
    "placeId",
    "source"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/locations/reverse?lat=6.4474&lon=3.4706" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/locations/reverse?lat=6.4474&lon=3.4706`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerLocationsReverseResponse = await response.json();
```

---

### `GET /api/v1/customer/locations/map-config`

Retrieve OpenStreetMap tile URL template and attribution for interactive map pin selection

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLocationsController.mapConfig`
- **TypeScript Response Type**: `GETCustomerLocationsMapConfigResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "provider": {
      "type": "string"
    },
    "geocoder": {
      "type": "string"
    },
    "tileUrlTemplate": {
      "type": "string"
    },
    "attribution": {
      "type": "string"
    }
  },
  "required": [
    "provider",
    "geocoder",
    "tileUrlTemplate",
    "attribution"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/locations/map-config" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/locations/map-config`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerLocationsMapConfigResponse = await response.json();
```

---

### `GET /api/v1/provider/profile`

Get authenticated provider profile including private legal details

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProvidersController.getProfile`
- **TypeScript Response Type**: `GETProviderProfileResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "legal_details": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "legal_details",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/profile" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/profile`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderProfileResponse = await response.json();
```

---

### `PATCH /api/v1/provider/profile`

Update provider public brand, coordinates, service radius, and operating hours

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProvidersController.updateProfile`
- **TypeScript Response Type**: `PATCHProviderProfileResponse`

**Request JSON Schema (UpdateProviderProfileDto):**
```json
{
  "type": "object",
  "properties": {
    "displayName": {
      "type": "string",
      "example": "Sparkle Clean Pro Ltd"
    },
    "publicBrandName": {
      "type": "string",
      "example": "Sparkle Clean"
    },
    "avatarUrl": {
      "type": "string"
    },
    "companyLogoUrl": {
      "type": "string"
    },
    "description": {
      "type": "string",
      "example": "Certified residential & commercial garment and upholstery care."
    },
    "contactPhone": {
      "type": "string",
      "example": "+2348098765432"
    },
    "baseFormattedAddress": {
      "type": "string",
      "example": "22 Allen Avenue, Ikeja, Lagos"
    },
    "baseCity": {
      "type": "string",
      "example": "Lagos"
    },
    "baseState": {
      "type": "string",
      "example": "Lagos State"
    },
    "baseLatitude": {
      "type": "number",
      "example": 6.6018
    },
    "baseLongitude": {
      "type": "number",
      "example": 3.3515
    },
    "serviceRadiusKm": {
      "type": "number",
      "example": 25
    },
    "operatingHours": {
      "type": "object",
      "example": {
        "mon": "08:00-18:00",
        "tue": "08:00-18:00",
        "sat": "09:00-15:00"
      }
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/provider/profile" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"displayName":"Sparkle Clean Pro Ltd","publicBrandName":"Sparkle Clean","avatarUrl":"https://example.com","companyLogoUrl":"https://example.com","description":"Certified residential & commercial garment and upholstery care.","contactPhone":"+2348098765432","baseFormattedAddress":"22 Allen Avenue, Ikeja, Lagos","baseCity":"Lagos","baseState":"Lagos State","baseLatitude":6.6018,"baseLongitude":3.3515,"serviceRadiusKm":25,"operatingHours":{"mon":"08:00-18:00","tue":"08:00-18:00","sat":"09:00-15:00"}}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/profile`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "displayName": "Sparkle Clean Pro Ltd",
    "publicBrandName": "Sparkle Clean",
    "avatarUrl": "https://example.com",
    "companyLogoUrl": "https://example.com",
    "description": "Certified residential & commercial garment and upholstery care.",
    "contactPhone": "+2348098765432",
    "baseFormattedAddress": "22 Allen Avenue, Ikeja, Lagos",
    "baseCity": "Lagos",
    "baseState": "Lagos State",
    "baseLatitude": 6.6018,
    "baseLongitude": 3.3515,
    "serviceRadiusKm": 25,
    "operatingHours": {
      "mon": "08:00-18:00",
      "tue": "08:00-18:00",
      "sat": "09:00-15:00"
    }
  } satisfies UpdateProviderProfileDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHProviderProfileResponse = await response.json();
```

---

### `PUT /api/v1/provider/profile/legal`

Update provider private legal, registration, and payout details

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProvidersController.updateLegal`
- **TypeScript Response Type**: `PUTProviderProfileLegalResponse`

**Request JSON Schema (UpdateProviderLegalDetailsDto):**
```json
{
  "type": "object",
  "properties": {
    "legalEntityName": {
      "type": "string",
      "example": "Sparkle Clean Professional Services Limited"
    },
    "registrationNumber": {
      "type": "string",
      "example": "RC-1849201"
    },
    "taxIdentificationNumber": {
      "type": "string",
      "example": "TIN-29384710"
    },
    "legalAddress": {
      "type": "string",
      "example": "22 Allen Avenue, Ikeja, Lagos"
    },
    "directorName": {
      "type": "string",
      "example": "Chidi Nwosu"
    },
    "payoutBankCode": {
      "type": "string",
      "example": "058"
    },
    "payoutAccountNumber": {
      "type": "string",
      "example": "0123456789"
    },
    "payoutAccountNumberMasked": {
      "type": "string",
      "example": "******4821"
    },
    "payoutAccountName": {
      "type": "string",
      "example": "Sparkle Clean Pro Ltd"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PUT "http://localhost:3000/api/v1/provider/profile/legal" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"legalEntityName":"Sparkle Clean Professional Services Limited","registrationNumber":"RC-1849201","taxIdentificationNumber":"TIN-29384710","legalAddress":"22 Allen Avenue, Ikeja, Lagos","directorName":"Chidi Nwosu","payoutBankCode":"058","payoutAccountNumber":"0123456789","payoutAccountNumberMasked":"******4821","payoutAccountName":"Sparkle Clean Pro Ltd"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/profile/legal`, {
  method: 'PUT',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "legalEntityName": "Sparkle Clean Professional Services Limited",
    "registrationNumber": "RC-1849201",
    "taxIdentificationNumber": "TIN-29384710",
    "legalAddress": "22 Allen Avenue, Ikeja, Lagos",
    "directorName": "Chidi Nwosu",
    "payoutBankCode": "058",
    "payoutAccountNumber": "0123456789",
    "payoutAccountNumberMasked": "******4821",
    "payoutAccountName": "Sparkle Clean Pro Ltd"
  } satisfies UpdateProviderLegalDetailsDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PUTProviderProfileLegalResponse = await response.json();
```

---

### `PATCH /api/v1/provider/profile/availability`

Toggle provider availability for incoming service matching

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProvidersController.updateAvailability`
- **TypeScript Response Type**: `PATCHProviderProfileAvailabilityResponse`

**Request JSON Schema (UpdateProviderAvailabilityDto):**
```json
{
  "type": "object",
  "properties": {
    "isAvailable": {
      "type": "boolean",
      "example": true
    }
  },
  "required": [
    "isAvailable"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "user_id": {},
    "is_available": {},
    "updated_at": {
      "type": "string"
    }
  },
  "required": [
    "user_id",
    "is_available",
    "updated_at"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/provider/profile/availability" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"isAvailable":true}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/profile/availability`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "isAvailable": true
  } satisfies UpdateProviderAvailabilityDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHProviderProfileAvailabilityResponse = await response.json();
```

---

### `GET /api/v1/customer/providers/:providerId`

View public provider profile and offered services (private legal data excluded)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerProvidersController.getPublicProvider`
- **Path Parameters**: `providerId`
- **TypeScript Response Type**: `GETCustomerProvidersProviderIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "user_id": {},
    "provider_type": {},
    "display_name": {},
    "public_brand_name": {},
    "avatar_url": {
      "nullable": true
    },
    "company_logo_url": {
      "nullable": true
    },
    "description": {},
    "base_city": {
      "nullable": true
    },
    "base_state": {
      "nullable": true
    },
    "base_latitude": {
      "nullable": true
    },
    "base_longitude": {
      "nullable": true
    },
    "service_radius_km": {},
    "operating_hours": {},
    "verification_status": {},
    "is_available": {},
    "rating_avg": {},
    "review_count": {},
    "completed_jobs_count": {},
    "reliability_score": {},
    "product_prices": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "category_id": {},
          "product_id": {},
          "product_slug": {
            "nullable": true
          },
          "product_name": {},
          "default_unit": {},
          "unit_price_kobo": {},
          "estimated_duration_minutes": {
            "nullable": true
          },
          "pickup_supported": {},
          "delivery_supported": {}
        },
        "required": [
          "id",
          "category_id",
          "product_id",
          "product_slug",
          "product_name",
          "default_unit",
          "unit_price_kobo",
          "estimated_duration_minutes",
          "pickup_supported",
          "delivery_supported"
        ]
      }
    },
    "services": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "category_id": {},
          "product_id": {},
          "product_slug": {
            "nullable": true
          },
          "product_name": {},
          "default_unit": {},
          "unit_price_kobo": {},
          "estimated_duration_minutes": {
            "nullable": true
          },
          "pickup_supported": {},
          "delivery_supported": {}
        },
        "required": [
          "id",
          "category_id",
          "product_id",
          "product_slug",
          "product_name",
          "default_unit",
          "unit_price_kobo",
          "estimated_duration_minutes",
          "pickup_supported",
          "delivery_supported"
        ]
      }
    }
  },
  "required": [
    "user_id",
    "provider_type",
    "display_name",
    "public_brand_name",
    "avatar_url",
    "company_logo_url",
    "description",
    "base_city",
    "base_state",
    "base_latitude",
    "base_longitude",
    "service_radius_km",
    "operating_hours",
    "verification_status",
    "is_available",
    "rating_avg",
    "review_count",
    "completed_jobs_count",
    "reliability_score",
    "product_prices",
    "services"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/providers/providerId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/providers/providerId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerProvidersProviderIdResponse = await response.json();
```

---

### `POST /api/v1/provider/verification/documents`

Submit a provider verification document uploaded to private storage

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderVerificationController.submitDocument`
- **TypeScript Response Type**: `POSTProviderVerificationDocumentsResponse`

**Request JSON Schema (SubmitVerificationDocumentDto):**
```json
{
  "type": "object",
  "properties": {
    "documentType": {
      "type": "string",
      "example": "cac_certificate"
    },
    "storagePath": {
      "type": "string",
      "example": "provider-id/cac_12345.pdf"
    },
    "mimeType": {
      "type": "string",
      "example": "application/pdf"
    },
    "fileSizeBytes": {
      "type": "number",
      "example": 425190
    }
  },
  "required": [
    "documentType",
    "storagePath",
    "mimeType",
    "fileSizeBytes"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/verification/documents" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"documentType":"cac_certificate","storagePath":"provider-id/cac_12345.pdf","mimeType":"application/pdf","fileSizeBytes":425190}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/verification/documents`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "documentType": "cac_certificate",
    "storagePath": "provider-id/cac_12345.pdf",
    "mimeType": "application/pdf",
    "fileSizeBytes": 425190
  } satisfies SubmitVerificationDocumentDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderVerificationDocumentsResponse = await response.json();
```

---

### `GET /api/v1/provider/verification/status`

Check provider verification status and submitted documents

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderVerificationController.getStatus`
- **TypeScript Response Type**: `GETProviderVerificationStatusResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "verificationStatus": {
      "type": "string"
    },
    "documents": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "id",
          "$id"
        ]
      }
    }
  },
  "required": [
    "verificationStatus",
    "documents"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/verification/status" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/verification/status`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderVerificationStatusResponse = await response.json();
```

---

### `PATCH /api/v1/admin/verification/documents/:documentId/review`

Approve or reject a provider verification document

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminVerificationController.reviewDocument`
- **Path Parameters**: `documentId`
- **TypeScript Response Type**: `PATCHAdminVerificationDocumentsDocumentIdReviewResponse`

**Request JSON Schema (ReviewVerificationDocumentDto):**
```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "verified",
        "rejected"
      ]
    },
    "reviewerNotes": {
      "type": "string",
      "example": "Verified CAC registration document."
    }
  },
  "required": [
    "status"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/verification/documents/documentId_01/review" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"status":"verified","reviewerNotes":"Verified CAC registration document."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/verification/documents/documentId_01/review`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "status": "verified",
    "reviewerNotes": "Verified CAC registration document."
  } satisfies ReviewVerificationDocumentDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminVerificationDocumentsDocumentIdReviewResponse = await response.json();
```

---

### `POST /api/v1/customer/storage/signed-upload`

Generate a scoped signed upload URL for profile or request images

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerStorageController.signedUpload`
- **TypeScript Response Type**: `POSTCustomerStorageSignedUploadResponse`

**Request JSON Schema (CreateSignedUploadDto):**
```json
{
  "type": "object",
  "properties": {
    "bucket": {
      "type": "string",
      "enum": [
        "profile-images",
        "provider-documents",
        "service-images",
        "request-images",
        "delivery-proofs",
        "company-assets"
      ],
      "example": "request-images"
    },
    "fileName": {
      "type": "string",
      "example": "sofa-stain.jpg"
    },
    "mimeType": {
      "type": "string",
      "example": "image/jpeg"
    },
    "fileSizeBytes": {
      "type": "number",
      "example": 1024000
    }
  },
  "required": [
    "bucket",
    "fileName",
    "mimeType",
    "fileSizeBytes"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "bucket": {
      "type": "string",
      "enum": [
        "profile-images",
        "provider-documents",
        "service-images",
        "request-images",
        "delivery-proofs",
        "company-assets"
      ],
      "example": "profile-images"
    },
    "fileId": {
      "type": "string"
    },
    "storagePath": {
      "type": "string"
    },
    "uploadEndpoint": {
      "type": "string"
    },
    "signedUploadUrl": {
      "type": "string"
    },
    "projectId": {
      "type": "string"
    },
    "permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "isPublic": {
      "type": "boolean"
    },
    "publicUrl": {
      "type": "string",
      "nullable": true
    },
    "fileName": {
      "type": "string"
    }
  },
  "required": [
    "bucket",
    "fileId",
    "storagePath",
    "uploadEndpoint",
    "signedUploadUrl",
    "projectId",
    "permissions",
    "isPublic",
    "publicUrl",
    "fileName"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/storage/signed-upload" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bucket":"request-images","fileName":"sofa-stain.jpg","mimeType":"image/jpeg","fileSizeBytes":1024000}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/storage/signed-upload`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bucket": "request-images",
    "fileName": "sofa-stain.jpg",
    "mimeType": "image/jpeg",
    "fileSizeBytes": 1024000
  } satisfies CreateSignedUploadDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerStorageSignedUploadResponse = await response.json();
```

---

### `POST /api/v1/customer/storage/signed-download`

Generate a temporary signed URL for a private request or delivery proof file

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerStorageController.signedDownload`
- **TypeScript Response Type**: `POSTCustomerStorageSignedDownloadResponse`

**Request JSON Schema (CreateSignedDownloadDto):**
```json
{
  "type": "object",
  "properties": {
    "bucket": {
      "type": "string",
      "enum": [
        "profile-images",
        "provider-documents",
        "service-images",
        "request-images",
        "delivery-proofs",
        "company-assets"
      ],
      "example": "provider-documents"
    },
    "storagePath": {
      "type": "string",
      "example": "user-uuid/cac_12345.pdf"
    }
  },
  "required": [
    "bucket",
    "storagePath"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "bucket": {
          "type": "string",
          "enum": [
            "profile-images",
            "provider-documents",
            "service-images",
            "request-images",
            "delivery-proofs",
            "company-assets"
          ],
          "example": "profile-images"
        },
        "fileId": {
          "type": "string"
        },
        "storagePath": {
          "type": "string"
        },
        "url": {
          "type": "string"
        },
        "expiresInSeconds": {
          "type": "null"
        }
      },
      "required": [
        "bucket",
        "fileId",
        "storagePath",
        "url",
        "expiresInSeconds"
      ]
    },
    {
      "type": "object",
      "properties": {
        "bucket": {
          "type": "string",
          "enum": [
            "profile-images",
            "provider-documents",
            "service-images",
            "request-images",
            "delivery-proofs",
            "company-assets"
          ],
          "example": "profile-images"
        },
        "fileId": {
          "type": "string"
        },
        "storagePath": {
          "type": "string"
        },
        "url": {
          "type": "string"
        },
        "expiresInSeconds": {
          "type": "number"
        }
      },
      "required": [
        "bucket",
        "fileId",
        "storagePath",
        "url",
        "expiresInSeconds"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/storage/signed-download" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bucket":"provider-documents","storagePath":"user-uuid/cac_12345.pdf"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/storage/signed-download`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bucket": "provider-documents",
    "storagePath": "user-uuid/cac_12345.pdf"
  } satisfies CreateSignedDownloadDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerStorageSignedDownloadResponse = await response.json();
```

---

### `POST /api/v1/provider/storage/signed-upload`

Generate a scoped signed upload URL for provider docs, services, or company assets

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderStorageController.signedUpload`
- **TypeScript Response Type**: `POSTProviderStorageSignedUploadResponse`

**Request JSON Schema (CreateSignedUploadDto):**
```json
{
  "type": "object",
  "properties": {
    "bucket": {
      "type": "string",
      "enum": [
        "profile-images",
        "provider-documents",
        "service-images",
        "request-images",
        "delivery-proofs",
        "company-assets"
      ],
      "example": "request-images"
    },
    "fileName": {
      "type": "string",
      "example": "sofa-stain.jpg"
    },
    "mimeType": {
      "type": "string",
      "example": "image/jpeg"
    },
    "fileSizeBytes": {
      "type": "number",
      "example": 1024000
    }
  },
  "required": [
    "bucket",
    "fileName",
    "mimeType",
    "fileSizeBytes"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "bucket": {
      "type": "string",
      "enum": [
        "profile-images",
        "provider-documents",
        "service-images",
        "request-images",
        "delivery-proofs",
        "company-assets"
      ],
      "example": "profile-images"
    },
    "fileId": {
      "type": "string"
    },
    "storagePath": {
      "type": "string"
    },
    "uploadEndpoint": {
      "type": "string"
    },
    "signedUploadUrl": {
      "type": "string"
    },
    "projectId": {
      "type": "string"
    },
    "permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "isPublic": {
      "type": "boolean"
    },
    "publicUrl": {
      "type": "string",
      "nullable": true
    },
    "fileName": {
      "type": "string"
    }
  },
  "required": [
    "bucket",
    "fileId",
    "storagePath",
    "uploadEndpoint",
    "signedUploadUrl",
    "projectId",
    "permissions",
    "isPublic",
    "publicUrl",
    "fileName"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/storage/signed-upload" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bucket":"request-images","fileName":"sofa-stain.jpg","mimeType":"image/jpeg","fileSizeBytes":1024000}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/storage/signed-upload`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bucket": "request-images",
    "fileName": "sofa-stain.jpg",
    "mimeType": "image/jpeg",
    "fileSizeBytes": 1024000
  } satisfies CreateSignedUploadDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderStorageSignedUploadResponse = await response.json();
```

---

### `POST /api/v1/provider/storage/signed-download`

Generate a temporary signed URL for private provider documents

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderStorageController.signedDownload`
- **TypeScript Response Type**: `POSTProviderStorageSignedDownloadResponse`

**Request JSON Schema (CreateSignedDownloadDto):**
```json
{
  "type": "object",
  "properties": {
    "bucket": {
      "type": "string",
      "enum": [
        "profile-images",
        "provider-documents",
        "service-images",
        "request-images",
        "delivery-proofs",
        "company-assets"
      ],
      "example": "provider-documents"
    },
    "storagePath": {
      "type": "string",
      "example": "user-uuid/cac_12345.pdf"
    }
  },
  "required": [
    "bucket",
    "storagePath"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "bucket": {
          "type": "string",
          "enum": [
            "profile-images",
            "provider-documents",
            "service-images",
            "request-images",
            "delivery-proofs",
            "company-assets"
          ],
          "example": "profile-images"
        },
        "fileId": {
          "type": "string"
        },
        "storagePath": {
          "type": "string"
        },
        "url": {
          "type": "string"
        },
        "expiresInSeconds": {
          "type": "null"
        }
      },
      "required": [
        "bucket",
        "fileId",
        "storagePath",
        "url",
        "expiresInSeconds"
      ]
    },
    {
      "type": "object",
      "properties": {
        "bucket": {
          "type": "string",
          "enum": [
            "profile-images",
            "provider-documents",
            "service-images",
            "request-images",
            "delivery-proofs",
            "company-assets"
          ],
          "example": "profile-images"
        },
        "fileId": {
          "type": "string"
        },
        "storagePath": {
          "type": "string"
        },
        "url": {
          "type": "string"
        },
        "expiresInSeconds": {
          "type": "number"
        }
      },
      "required": [
        "bucket",
        "fileId",
        "storagePath",
        "url",
        "expiresInSeconds"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/storage/signed-download" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bucket":"provider-documents","storagePath":"user-uuid/cac_12345.pdf"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/storage/signed-download`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bucket": "provider-documents",
    "storagePath": "user-uuid/cac_12345.pdf"
  } satisfies CreateSignedDownloadDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderStorageSignedDownloadResponse = await response.json();
```

---

### `GET /api/v1/customer/categories`

List active service categories and subcategories

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerCategoriesController.listCategories`
- **TypeScript Response Type**: `GETCustomerCategoriesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "subcategories": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": {}
        }
      },
      "id": {
        "type": "string"
      }
    },
    "required": [
      "subcategories",
      "id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/categories" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/categories`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerCategoriesResponse = await response.json();
```

---

### `GET /api/v1/provider/categories`

List active service categories available for provider listings

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderCategoriesController.listCategories`
- **TypeScript Response Type**: `GETProviderCategoriesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "subcategories": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": {}
        }
      },
      "id": {
        "type": "string"
      }
    },
    "required": [
      "subcategories",
      "id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/categories" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/categories`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderCategoriesResponse = await response.json();
```

---

### `GET /api/v1/admin/categories`

List all service categories including inactive ones

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminCategoriesController.listAll`
- **TypeScript Response Type**: `GETAdminCategoriesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "subcategories": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": {}
        }
      },
      "id": {
        "type": "string"
      }
    },
    "required": [
      "subcategories",
      "id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/categories" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/categories`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminCategoriesResponse = await response.json();
```

---

### `POST /api/v1/admin/categories`

Create a new service category dynamically

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminCategoriesController.create`
- **TypeScript Response Type**: `POSTAdminCategoriesResponse`

**Request JSON Schema (CreateCategoryDto):**
```json
{
  "type": "object",
  "properties": {
    "slug": {
      "type": "string",
      "example": "laundry-dry-cleaning"
    },
    "name": {
      "type": "string",
      "example": "Laundry & Dry Cleaning"
    },
    "description": {
      "type": "string",
      "example": "Garment washing, steam pressing, and delicate dry cleaning."
    },
    "imageUrl": {
      "type": "string"
    },
    "sortOrder": {
      "type": "number",
      "example": 1
    }
  },
  "required": [
    "slug",
    "name"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/categories" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"slug":"laundry-dry-cleaning","name":"Laundry & Dry Cleaning","description":"Garment washing, steam pressing, and delicate dry cleaning.","imageUrl":"https://example.com","sortOrder":1}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/categories`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "slug": "laundry-dry-cleaning",
    "name": "Laundry & Dry Cleaning",
    "description": "Garment washing, steam pressing, and delicate dry cleaning.",
    "imageUrl": "https://example.com",
    "sortOrder": 1
  } satisfies CreateCategoryDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminCategoriesResponse = await response.json();
```

---

### `PATCH /api/v1/admin/categories/:categoryId`

Edit service category metadata or active state

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminCategoriesController.update`
- **Path Parameters**: `categoryId`
- **TypeScript Response Type**: `PATCHAdminCategoriesCategoryIdResponse`

**Request JSON Schema (UpdateCategoryDto):**
```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "imageUrl": {
      "type": "string"
    },
    "isActive": {
      "type": "boolean"
    },
    "sortOrder": {
      "type": "number"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/categories/categoryId_01" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"name":"string","description":"string","imageUrl":"https://example.com","isActive":true,"sortOrder":0}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/categories/categoryId_01`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "name": "string",
    "description": "string",
    "imageUrl": "https://example.com",
    "isActive": true,
    "sortOrder": 0
  } satisfies UpdateCategoryDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminCategoriesCategoryIdResponse = await response.json();
```

---

### `DELETE /api/v1/admin/categories/:categoryId`

Deactivate a service category without breaking historical bookings

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminCategoriesController.deactivate`
- **Path Parameters**: `categoryId`
- **TypeScript Response Type**: `DELETEAdminCategoriesCategoryIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/admin/categories/categoryId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/categories/categoryId_01`, {
  method: 'DELETE',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: DELETEAdminCategoriesCategoryIdResponse = await response.json();
```

---

### `POST /api/v1/admin/categories/:categoryId/subcategories`

Create a subcategory under an existing category

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminCategoriesController.createSubcategory`
- **Path Parameters**: `categoryId`
- **TypeScript Response Type**: `POSTAdminCategoriesCategoryIdSubcategoriesResponse`

**Request JSON Schema (CreateSubcategoryDto):**
```json
{
  "type": "object",
  "properties": {
    "slug": {
      "type": "string",
      "example": "suit-care"
    },
    "name": {
      "type": "string",
      "example": "Suit & Formalwear Care"
    },
    "description": {
      "type": "string"
    },
    "imageUrl": {
      "type": "string"
    }
  },
  "required": [
    "slug",
    "name"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/categories/categoryId_01/subcategories" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"slug":"suit-care","name":"Suit & Formalwear Care","description":"string","imageUrl":"https://example.com"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/categories/categoryId_01/subcategories`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "slug": "suit-care",
    "name": "Suit & Formalwear Care",
    "description": "string",
    "imageUrl": "https://example.com"
  } satisfies CreateSubcategoryDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminCategoriesCategoryIdSubcategoriesResponse = await response.json();
```

---

### `GET /api/v1/customer/products`

Browse central Vokko product catalogue with category, search, and pagination filters

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerProductsController.list`
- **Query Parameters**:
  - `categoryId` (`string`, optional): Query filter
  - `subcategoryId` (`string`, optional): Query filter
  - `search` (`string`, optional): Query filter
  - `page` (`number`, optional): Query filter
  - `limit` (`number`, optional): Query filter
- **TypeScript Response Type**: `GETCustomerProductsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "category": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {},
              "slug": {}
            },
            "required": [
              "id",
              "name",
              "slug"
            ],
            "nullable": true
          },
          "subcategory": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {},
              "slug": {}
            },
            "required": [
              "id",
              "name",
              "slug"
            ],
            "nullable": true
          },
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "category",
          "subcategory",
          "id",
          "$id"
        ]
      }
    },
    "pagination": {
      "type": "object",
      "properties": {
        "page": {
          "type": "number"
        },
        "limit": {
          "type": "number"
        },
        "total": {
          "type": "number"
        },
        "totalPages": {
          "type": "number"
        }
      },
      "required": [
        "page",
        "limit",
        "total",
        "totalPages"
      ]
    }
  },
  "required": [
    "items",
    "pagination"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/products?categoryId=1&subcategoryId=1&search=1" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/products?categoryId=1&subcategoryId=1&search=1`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerProductsResponse = await response.json();
```

---

### `GET /api/v1/customer/products/:productId`

Get full product details, category, images, and unit specification

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerProductsController.getOne`
- **Path Parameters**: `productId`
- **TypeScript Response Type**: `GETCustomerProductsProductIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "subcategory": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "category",
    "subcategory",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/products/productId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/products/productId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerProductsProductIdResponse = await response.json();
```

---

### `GET /api/v1/provider/products`

Browse central Vokko product catalogue when selecting products to price

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderProductsController.list`
- **Query Parameters**:
  - `categoryId` (`string`, optional): Query filter
  - `subcategoryId` (`string`, optional): Query filter
  - `search` (`string`, optional): Query filter
  - `page` (`number`, optional): Query filter
  - `limit` (`number`, optional): Query filter
- **TypeScript Response Type**: `GETProviderProductsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "category": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {},
              "slug": {}
            },
            "required": [
              "id",
              "name",
              "slug"
            ],
            "nullable": true
          },
          "subcategory": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {},
              "slug": {}
            },
            "required": [
              "id",
              "name",
              "slug"
            ],
            "nullable": true
          },
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "category",
          "subcategory",
          "id",
          "$id"
        ]
      }
    },
    "pagination": {
      "type": "object",
      "properties": {
        "page": {
          "type": "number"
        },
        "limit": {
          "type": "number"
        },
        "total": {
          "type": "number"
        },
        "totalPages": {
          "type": "number"
        }
      },
      "required": [
        "page",
        "limit",
        "total",
        "totalPages"
      ]
    }
  },
  "required": [
    "items",
    "pagination"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/products?categoryId=1&subcategoryId=1&search=1" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/products?categoryId=1&subcategoryId=1&search=1`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderProductsResponse = await response.json();
```

---

### `GET /api/v1/provider/products/:productId`

Get a central catalogue product definition

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderProductsController.getOne`
- **Path Parameters**: `productId`
- **TypeScript Response Type**: `GETProviderProductsProductIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "subcategory": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "category",
    "subcategory",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/products/productId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/products/productId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderProductsProductIdResponse = await response.json();
```

---

### `GET /api/v1/admin/products`

List all central catalogue products including inactive items

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminProductsController.listAll`
- **Query Parameters**:
  - `categoryId` (`string`, optional): Query filter
  - `subcategoryId` (`string`, optional): Query filter
  - `search` (`string`, optional): Query filter
  - `activeOnly` (`boolean`, optional): Query filter
  - `page` (`number`, optional): Query filter
  - `limit` (`number`, optional): Query filter
- **TypeScript Response Type**: `GETAdminProductsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "category": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {},
              "slug": {}
            },
            "required": [
              "id",
              "name",
              "slug"
            ],
            "nullable": true
          },
          "subcategory": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {},
              "slug": {}
            },
            "required": [
              "id",
              "name",
              "slug"
            ],
            "nullable": true
          },
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "category",
          "subcategory",
          "id",
          "$id"
        ]
      }
    },
    "pagination": {
      "type": "object",
      "properties": {
        "page": {
          "type": "number"
        },
        "limit": {
          "type": "number"
        },
        "total": {
          "type": "number"
        },
        "totalPages": {
          "type": "number"
        }
      },
      "required": [
        "page",
        "limit",
        "total",
        "totalPages"
      ]
    }
  },
  "required": [
    "items",
    "pagination"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/products?categoryId=1&subcategoryId=1&search=1" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/products?categoryId=1&subcategoryId=1&search=1`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminProductsResponse = await response.json();
```

---

### `POST /api/v1/admin/products`

Add a new standardized product to the central Vokko catalogue

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminProductsController.create`
- **TypeScript Response Type**: `POSTAdminProductsResponse`

**Request JSON Schema (CreateProductDto):**
```json
{
  "type": "object",
  "properties": {
    "categoryId": {
      "type": "string",
      "example": "cat_laundry_dry_cleaning"
    },
    "subcategoryId": {
      "type": "string",
      "example": "subcat_everyday_wear"
    },
    "slug": {
      "type": "string",
      "example": "silk-blouse"
    },
    "name": {
      "type": "string",
      "example": "Silk Blouses"
    },
    "description": {
      "type": "string",
      "example": "Gentle solvent clean and low-heat steam press for silk garments."
    },
    "imageUrls": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "defaultUnit": {
      "type": "string",
      "example": "per_item"
    },
    "isActive": {
      "type": "boolean",
      "example": true
    },
    "sortOrder": {
      "type": "number",
      "example": 10
    }
  },
  "required": [
    "categoryId",
    "slug",
    "name"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "subcategory": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "category",
    "subcategory",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/products" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":"cat_laundry_dry_cleaning","subcategoryId":"subcat_everyday_wear","slug":"silk-blouse","name":"Silk Blouses","description":"Gentle solvent clean and low-heat steam press for silk garments.","imageUrls":["https://example.com"],"defaultUnit":"per_item","isActive":true,"sortOrder":10}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/products`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "categoryId": "cat_laundry_dry_cleaning",
    "subcategoryId": "subcat_everyday_wear",
    "slug": "silk-blouse",
    "name": "Silk Blouses",
    "description": "Gentle solvent clean and low-heat steam press for silk garments.",
    "imageUrls": [
      "https://example.com"
    ],
    "defaultUnit": "per_item",
    "isActive": true,
    "sortOrder": 10
  } satisfies CreateProductDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminProductsResponse = await response.json();
```

---

### `PATCH /api/v1/admin/products/:productId`

Update a central catalogue product

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminProductsController.update`
- **Path Parameters**: `productId`
- **TypeScript Response Type**: `PATCHAdminProductsProductIdResponse`

**Request JSON Schema (UpdateProductDto):**
```json
{
  "type": "object",
  "properties": {
    "categoryId": {
      "type": "string"
    },
    "subcategoryId": {
      "type": "string"
    },
    "name": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "imageUrls": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "defaultUnit": {
      "type": "string"
    },
    "isActive": {
      "type": "boolean"
    },
    "sortOrder": {
      "type": "number"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "subcategory": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "category",
    "subcategory",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/products/productId_01" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":"vokko_6b07_001","subcategoryId":"vokko_6b07_001","name":"string","description":"string","imageUrls":["https://example.com"],"defaultUnit":"string","isActive":true,"sortOrder":0}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/products/productId_01`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "categoryId": "vokko_6b07_001",
    "subcategoryId": "vokko_6b07_001",
    "name": "string",
    "description": "string",
    "imageUrls": [
      "https://example.com"
    ],
    "defaultUnit": "string",
    "isActive": true,
    "sortOrder": 0
  } satisfies UpdateProductDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminProductsProductIdResponse = await response.json();
```

---

### `DELETE /api/v1/admin/products/:productId`

Deactivate a central catalogue product without breaking historical orders

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminProductsController.deactivate`
- **Path Parameters**: `productId`
- **TypeScript Response Type**: `DELETEAdminProductsProductIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "subcategory": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "category",
    "subcategory",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/admin/products/productId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/products/productId_01`, {
  method: 'DELETE',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: DELETEAdminProductsProductIdResponse = await response.json();
```

---

### `GET /api/v1/provider/services`

List central catalogue product prices configured by the authenticated provider

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderServicesController.listOwn`
- **TypeScript Response Type**: `GETProviderServicesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "product": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "slug": {},
          "name": {},
          "description": {},
          "default_unit": {},
          "image_urls": {}
        },
        "required": [
          "id",
          "slug",
          "name",
          "description",
          "default_unit",
          "image_urls"
        ],
        "nullable": true
      },
      "category": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {},
          "slug": {}
        },
        "required": [
          "id",
          "name",
          "slug"
        ],
        "nullable": true
      }
    },
    "required": [
      "id",
      "$id",
      "product",
      "category"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/services" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/services`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderServicesResponse = await response.json();
```

---

### `POST /api/v1/provider/services`

Configure provider unit price (integer kobo) for an active central catalogue product (custom product names disallowed)

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderServicesController.configurePrice`
- **TypeScript Response Type**: `POSTProviderServicesResponse`

**Request JSON Schema (ConfigureProviderProductPriceDto):**
```json
{
  "type": "object",
  "properties": {
    "categoryId": {
      "type": "string",
      "example": "cat_laundry_dry_cleaning"
    },
    "productId": {
      "type": "string",
      "description": "Central Vokko catalogue product ID (providers cannot create arbitrary product names)",
      "example": "prod_shirt"
    },
    "unitPriceKobo": {
      "type": "number",
      "description": "Provider unit price in integer kobo (e.g. 70000 = ₦700)",
      "example": 70000
    },
    "estimatedDurationMinutes": {
      "type": "number",
      "example": 120
    },
    "pickupSupported": {
      "type": "boolean",
      "example": true
    },
    "deliverySupported": {
      "type": "boolean",
      "example": true
    },
    "isAvailable": {
      "type": "boolean",
      "example": true
    },
    "notes": {
      "type": "string",
      "example": "Includes mild stain removal and hanger packaging."
    }
  },
  "required": [
    "categoryId",
    "productId",
    "unitPriceKobo"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "product": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "slug": {},
        "name": {},
        "description": {},
        "default_unit": {},
        "image_urls": {}
      },
      "required": [
        "id",
        "slug",
        "name",
        "description",
        "default_unit",
        "image_urls"
      ],
      "nullable": true
    },
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    }
  },
  "required": [
    "id",
    "$id",
    "product",
    "category"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/services" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":"cat_laundry_dry_cleaning","productId":"prod_shirt","unitPriceKobo":70000,"estimatedDurationMinutes":120,"pickupSupported":true,"deliverySupported":true,"isAvailable":true,"notes":"Includes mild stain removal and hanger packaging."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/services`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "categoryId": "cat_laundry_dry_cleaning",
    "productId": "prod_shirt",
    "unitPriceKobo": 70000,
    "estimatedDurationMinutes": 120,
    "pickupSupported": true,
    "deliverySupported": true,
    "isAvailable": true,
    "notes": "Includes mild stain removal and hanger packaging."
  } satisfies ConfigureProviderProductPriceDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderServicesResponse = await response.json();
```

---

### `PATCH /api/v1/provider/services/:serviceId`

Update provider product unit price, availability, or pickup/delivery flags

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderServicesController.update`
- **Path Parameters**: `serviceId`
- **TypeScript Response Type**: `PATCHProviderServicesServiceIdResponse`

**Request JSON Schema (UpdateProviderProductPriceDto):**
```json
{
  "type": "object",
  "properties": {
    "unitPriceKobo": {
      "type": "number",
      "description": "Updated unit price in integer kobo",
      "example": 75000
    },
    "estimatedDurationMinutes": {
      "type": "number",
      "example": 180
    },
    "isAvailable": {
      "type": "boolean",
      "example": true
    },
    "pickupSupported": {
      "type": "boolean",
      "example": true
    },
    "deliverySupported": {
      "type": "boolean",
      "example": true
    },
    "notes": {
      "type": "string"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "product": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "slug": {},
        "name": {},
        "description": {},
        "default_unit": {},
        "image_urls": {}
      },
      "required": [
        "id",
        "slug",
        "name",
        "description",
        "default_unit",
        "image_urls"
      ],
      "nullable": true
    },
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    }
  },
  "required": [
    "id",
    "$id",
    "product",
    "category"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/provider/services/serviceId_01" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"unitPriceKobo":75000,"estimatedDurationMinutes":180,"isAvailable":true,"pickupSupported":true,"deliverySupported":true,"notes":"string"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/services/serviceId_01`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "unitPriceKobo": 75000,
    "estimatedDurationMinutes": 180,
    "isAvailable": true,
    "pickupSupported": true,
    "deliverySupported": true,
    "notes": "string"
  } satisfies UpdateProviderProductPriceDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHProviderServicesServiceIdResponse = await response.json();
```

---

### `DELETE /api/v1/provider/services/:serviceId`

Remove a configured product price from provider offerings

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderServicesController.remove`
- **Path Parameters**: `serviceId`
- **TypeScript Response Type**: `DELETEProviderServicesServiceIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "deleted": {
      "type": "boolean"
    },
    "serviceId": {
      "type": "string"
    },
    "productPriceId": {
      "type": "string"
    }
  },
  "required": [
    "deleted",
    "serviceId",
    "productPriceId"
  ]
}
```

**Example cURL Call:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/provider/services/serviceId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/services/serviceId_01`, {
  method: 'DELETE',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: DELETEProviderServicesServiceIdResponse = await response.json();
```

---

### `GET /api/v1/customer/services`

Discover active provider catalogue product offerings filtered by category, product, and max unit price (kobo)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerServicesController.discover`
- **Query Parameters**:
  - `categoryId` (`string`, optional): Query filter
  - `productId` (`string`, optional): Query filter
  - `maxPriceKobo` (`number`, optional): Query filter
- **TypeScript Response Type**: `GETCustomerServicesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "provider": {
        "type": "object",
        "properties": {
          "user_id": {},
          "public_brand_name": {},
          "rating_avg": {},
          "verification_status": {},
          "base_city": {
            "nullable": true
          }
        },
        "required": [
          "user_id",
          "public_brand_name",
          "rating_avg",
          "verification_status",
          "base_city"
        ]
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "product": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "slug": {},
          "name": {},
          "description": {},
          "default_unit": {},
          "image_urls": {}
        },
        "required": [
          "id",
          "slug",
          "name",
          "description",
          "default_unit",
          "image_urls"
        ],
        "nullable": true
      },
      "category": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {},
          "slug": {}
        },
        "required": [
          "id",
          "name",
          "slug"
        ],
        "nullable": true
      }
    },
    "required": [
      "provider",
      "id",
      "$id",
      "product",
      "category"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/services?categoryId=1&productId=1&maxPriceKobo=1" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/services?categoryId=1&productId=1&maxPriceKobo=1`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerServicesResponse = await response.json();
```

---

### `GET /api/v1/customer/orders/:orderId/matches`

Find and compare active providers covering ALL products in an order with itemized kobo breakdowns

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerMatchingController.findMatches`
- **Query Parameters**:
  - `maxDistanceKm` (`number`, optional): Query filter
  - `maxPriceKobo` (`number`, optional): Query filter
  - `minRating` (`number`, optional): Query filter
- **Path Parameters**: `orderId`
- **TypeScript Response Type**: `GETCustomerOrdersOrderIdMatchesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "providerId": {
        "type": "string"
      },
      "publicBrandName": {
        "type": "string"
      },
      "providerType": {
        "type": "string"
      },
      "verificationStatus": {
        "type": "string"
      },
      "isAvailable": {
        "type": "boolean"
      },
      "ratingAvg": {
        "type": "number"
      },
      "reviewCount": {
        "type": "number"
      },
      "completedJobsCount": {
        "type": "number"
      },
      "distanceKm": {
        "type": "number"
      },
      "subtotalKobo": {
        "type": "number"
      },
      "platformFeeKobo": {
        "type": "number"
      },
      "estimatedTotalKobo": {
        "type": "number"
      },
      "lineItems": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "productId": {
              "type": "string"
            },
            "productSlug": {
              "type": "string"
            },
            "productName": {
              "type": "string"
            },
            "providerProductPriceId": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            },
            "unitPriceKobo": {
              "type": "number"
            },
            "lineTotalKobo": {
              "type": "number"
            }
          },
          "required": [
            "productId",
            "productSlug",
            "productName",
            "providerProductPriceId",
            "quantity",
            "unitPriceKobo",
            "lineTotalKobo"
          ]
        }
      },
      "matchScore": {
        "type": "number"
      },
      "scoreBreakdown": {
        "type": "object",
        "additionalProperties": {
          "type": "number"
        }
      }
    },
    "required": [
      "providerId",
      "publicBrandName",
      "providerType",
      "verificationStatus",
      "isAvailable",
      "ratingAvg",
      "reviewCount",
      "completedJobsCount",
      "distanceKm",
      "subtotalKobo",
      "platformFeeKobo",
      "estimatedTotalKobo",
      "lineItems",
      "matchScore",
      "scoreBreakdown"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/orders/orderId_01/matches?maxDistanceKm=1&maxPriceKobo=1&minRating=1" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders/orderId_01/matches?maxDistanceKm=1&maxPriceKobo=1&minRating=1`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerOrdersOrderIdMatchesResponse = await response.json();
```

---

### `POST /api/v1/customer/orders/:orderId/matches/refresh`

Re-run full-order provider matching engine and refresh ranked candidate breakdowns

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerMatchingController.refreshMatches`
- **Path Parameters**: `orderId`
- **TypeScript Response Type**: `POSTCustomerOrdersOrderIdMatchesRefreshResponse`

**Success Response Schema (`201`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "providerId": {
        "type": "string"
      },
      "publicBrandName": {
        "type": "string"
      },
      "providerType": {
        "type": "string"
      },
      "verificationStatus": {
        "type": "string"
      },
      "isAvailable": {
        "type": "boolean"
      },
      "ratingAvg": {
        "type": "number"
      },
      "reviewCount": {
        "type": "number"
      },
      "completedJobsCount": {
        "type": "number"
      },
      "distanceKm": {
        "type": "number"
      },
      "subtotalKobo": {
        "type": "number"
      },
      "platformFeeKobo": {
        "type": "number"
      },
      "estimatedTotalKobo": {
        "type": "number"
      },
      "lineItems": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "productId": {
              "type": "string"
            },
            "productSlug": {
              "type": "string"
            },
            "productName": {
              "type": "string"
            },
            "providerProductPriceId": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            },
            "unitPriceKobo": {
              "type": "number"
            },
            "lineTotalKobo": {
              "type": "number"
            }
          },
          "required": [
            "productId",
            "productSlug",
            "productName",
            "providerProductPriceId",
            "quantity",
            "unitPriceKobo",
            "lineTotalKobo"
          ]
        }
      },
      "matchScore": {
        "type": "number"
      },
      "scoreBreakdown": {
        "type": "object",
        "additionalProperties": {
          "type": "number"
        }
      }
    },
    "required": [
      "providerId",
      "publicBrandName",
      "providerType",
      "verificationStatus",
      "isAvailable",
      "ratingAvg",
      "reviewCount",
      "completedJobsCount",
      "distanceKm",
      "subtotalKobo",
      "platformFeeKobo",
      "estimatedTotalKobo",
      "lineItems",
      "matchScore",
      "scoreBreakdown"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/orders/orderId_01/matches/refresh" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders/orderId_01/matches/refresh`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerOrdersOrderIdMatchesRefreshResponse = await response.json();
```

---

### `GET /api/v1/provider/matching-orders`

List open customer orders matched to the provider with calculated catalogue breakdowns

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderMatchingController.listProviderMatches`
- **TypeScript Response Type**: `GETProviderMatchingOrdersResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "order_id": {
        "type": "string"
      },
      "match_score": {},
      "distance_km": {},
      "subtotal_kobo": {},
      "platform_fee_kobo": {},
      "estimated_total_kobo": {},
      "line_items_snapshot": {},
      "refreshed_at": {},
      "order": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "order_reference": {},
          "category_id": {},
          "preferred_date": {},
          "preferred_time": {},
          "requires_pickup": {},
          "requires_return_delivery": {},
          "status": {},
          "formatted_address": {},
          "items": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/AppwriteRow"
            }
          }
        },
        "required": [
          "id",
          "order_reference",
          "category_id",
          "preferred_date",
          "preferred_time",
          "requires_pickup",
          "requires_return_delivery",
          "status",
          "formatted_address",
          "items"
        ],
        "nullable": true
      }
    },
    "required": [
      "id",
      "order_id",
      "match_score",
      "distance_km",
      "subtotal_kobo",
      "platform_fee_kobo",
      "estimated_total_kobo",
      "line_items_snapshot",
      "refreshed_at",
      "order"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/matching-orders" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/matching-orders`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderMatchingOrdersResponse = await response.json();
```

---

### `GET /api/v1/customer/orders`

List all orders created by the authenticated customer

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerOrdersController.list`
- **TypeScript Response Type**: `GETCustomerOrdersResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "items": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "category": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {},
          "slug": {}
        },
        "required": [
          "id",
          "name",
          "slug"
        ],
        "nullable": true
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "items",
      "category",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/orders" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerOrdersResponse = await response.json();
```

---

### `POST /api/v1/customer/orders`

Create a structured order from central catalogue products, quantities, and pickup address

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerOrdersController.create`
- **TypeScript Response Type**: `POSTCustomerOrdersResponse`

**Request JSON Schema (CreateOrderDto):**
```json
{
  "type": "object",
  "properties": {
    "categoryId": {
      "type": "string",
      "example": "cat_laundry_dry_cleaning"
    },
    "subcategoryId": {
      "type": "string",
      "example": "subcat_everyday_wear"
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/OrderItemInputDto"
      }
    },
    "addressId": {
      "type": "string",
      "description": "Saved customer address ID (if omitted, inline coordinates are required)"
    },
    "formattedAddress": {
      "type": "string",
      "example": "24 Admiralty Way, Lekki Phase 1, Lagos"
    },
    "latitude": {
      "type": "number",
      "example": 6.4474
    },
    "longitude": {
      "type": "number",
      "example": 3.4706
    },
    "locationVerificationStatus": {
      "type": "string",
      "enum": [
        "unverified",
        "geocoded",
        "pin_verified",
        "gps_verified"
      ]
    },
    "landmark": {
      "type": "string",
      "example": "Opposite Zenith Bank"
    },
    "deliveryInstructions": {
      "type": "string",
      "example": "Call on arrival at the main gate"
    },
    "preferredDate": {
      "type": "string",
      "example": "2026-12-05"
    },
    "preferredTime": {
      "type": "string",
      "example": "10:00"
    },
    "requiresPickup": {
      "type": "boolean",
      "default": true
    },
    "requiresReturnDelivery": {
      "type": "boolean",
      "default": true
    },
    "additionalInstructions": {
      "type": "string",
      "example": "Separate white shirts from dark trousers."
    }
  },
  "required": [
    "categoryId",
    "items",
    "preferredDate",
    "preferredTime"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "id",
          "$id"
        ]
      }
    },
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ]
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "items",
    "category",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/orders" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":"cat_laundry_dry_cleaning","subcategoryId":"subcat_everyday_wear","items":[{"productId":"prod_shirt","quantity":3,"notes":"Starch lightly and fold"}],"addressId":"vokko_6b07_001","formattedAddress":"24 Admiralty Way, Lekki Phase 1, Lagos","latitude":6.4474,"longitude":3.4706,"locationVerificationStatus":"unverified","landmark":"Opposite Zenith Bank","deliveryInstructions":"Call on arrival at the main gate","preferredDate":"2026-12-05","preferredTime":"10:00","requiresPickup":true,"requiresReturnDelivery":true,"additionalInstructions":"Separate white shirts from dark trousers."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "categoryId": "cat_laundry_dry_cleaning",
    "subcategoryId": "subcat_everyday_wear",
    "items": [
      {
        "productId": "prod_shirt",
        "quantity": 3,
        "notes": "Starch lightly and fold"
      }
    ],
    "addressId": "vokko_6b07_001",
    "formattedAddress": "24 Admiralty Way, Lekki Phase 1, Lagos",
    "latitude": 6.4474,
    "longitude": 3.4706,
    "locationVerificationStatus": "unverified",
    "landmark": "Opposite Zenith Bank",
    "deliveryInstructions": "Call on arrival at the main gate",
    "preferredDate": "2026-12-05",
    "preferredTime": "10:00",
    "requiresPickup": true,
    "requiresReturnDelivery": true,
    "additionalInstructions": "Separate white shirts from dark trousers."
  } satisfies CreateOrderDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerOrdersResponse = await response.json();
```

---

### `GET /api/v1/customer/orders/:orderId`

Retrieve full order details, catalogue line items, and cached matches

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerOrdersController.getOne`
- **Path Parameters**: `orderId`
- **TypeScript Response Type**: `GETCustomerOrdersOrderIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "matches": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    }
  },
  "required": [
    "id",
    "$id",
    "items",
    "matches",
    "category"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/orders/orderId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders/orderId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerOrdersOrderIdResponse = await response.json();
```

---

### `PATCH /api/v1/customer/orders/:orderId`

Update order products, schedule, or pickup address prior to booking

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerOrdersController.update`
- **Path Parameters**: `orderId`
- **TypeScript Response Type**: `PATCHCustomerOrdersOrderIdResponse`

**Request JSON Schema (UpdateOrderDto):**
```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/OrderItemInputDto"
      }
    },
    "addressId": {
      "type": "string"
    },
    "formattedAddress": {
      "type": "string"
    },
    "latitude": {
      "type": "number"
    },
    "longitude": {
      "type": "number"
    },
    "locationVerificationStatus": {
      "type": "string",
      "enum": [
        "unverified",
        "geocoded",
        "pin_verified",
        "gps_verified"
      ]
    },
    "landmark": {
      "type": "string"
    },
    "deliveryInstructions": {
      "type": "string"
    },
    "preferredDate": {
      "type": "string"
    },
    "preferredTime": {
      "type": "string"
    },
    "requiresPickup": {
      "type": "boolean"
    },
    "requiresReturnDelivery": {
      "type": "boolean"
    },
    "additionalInstructions": {
      "type": "string"
    }
  }
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "matches": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "category": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {},
        "slug": {}
      },
      "required": [
        "id",
        "name",
        "slug"
      ],
      "nullable": true
    }
  },
  "required": [
    "id",
    "$id",
    "items",
    "matches",
    "category"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/customer/orders/orderId_01" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":"prod_shirt","quantity":3,"notes":"Starch lightly and fold"}],"addressId":"vokko_6b07_001","formattedAddress":"string","latitude":6.4474,"longitude":3.4706,"locationVerificationStatus":"unverified","landmark":"string","deliveryInstructions":"string","preferredDate":"string","preferredTime":"string","requiresPickup":true,"requiresReturnDelivery":true,"additionalInstructions":"string"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders/orderId_01`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "items": [
      {
        "productId": "prod_shirt",
        "quantity": 3,
        "notes": "Starch lightly and fold"
      }
    ],
    "addressId": "vokko_6b07_001",
    "formattedAddress": "string",
    "latitude": 6.4474,
    "longitude": 3.4706,
    "locationVerificationStatus": "unverified",
    "landmark": "string",
    "deliveryInstructions": "string",
    "preferredDate": "string",
    "preferredTime": "string",
    "requiresPickup": true,
    "requiresReturnDelivery": true,
    "additionalInstructions": "string"
  } satisfies UpdateOrderDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHCustomerOrdersOrderIdResponse = await response.json();
```

---

### `POST /api/v1/customer/orders/:orderId/cancel`

Cancel an unbooked order

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerOrdersController.cancel`
- **Path Parameters**: `orderId`
- **TypeScript Response Type**: `POSTCustomerOrdersOrderIdCancelResponse`

**Request JSON Schema (CancelOrderDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "Schedule changed"
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/orders/orderId_01/cancel" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Schedule changed"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders/orderId_01/cancel`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "Schedule changed"
  } satisfies CancelOrderDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerOrdersOrderIdCancelResponse = await response.json();
```

---

### `POST /api/v1/customer/orders/:orderId/book`

Confirm provider selection on an order, lock duplicate bookings, snapshot prices, and initialize payment

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerOrdersController.book`
- **Path Parameters**: `orderId`
- **TypeScript Response Type**: `POSTCustomerOrdersOrderIdBookResponse`

**Request JSON Schema (BookOrderDto):**
```json
{
  "type": "object",
  "properties": {
    "providerId": {
      "type": "string",
      "example": "prv_user_123",
      "description": "Chosen provider user_id from matched breakdown"
    },
    "deliveryFeeKobo": {
      "type": "number",
      "example": 150000,
      "description": "Authoritative delivery allocation fee in integer kobo (defaults to 0 when self-dropped or quoted later)"
    },
    "paymentMethod": {
      "type": "string",
      "enum": [
        "kora",
        "wallet"
      ],
      "default": "kora"
    },
    "idempotencyKey": {
      "type": "string",
      "example": "idem_book_order_001"
    },
    "callbackUrl": {
      "type": "string",
      "example": "https://vokko.app/bookings/callback"
    }
  },
  "required": [
    "providerId"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "order": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "booking": {
      "$ref": "#/components/schemas/AppwriteRow"
    },
    "payment": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ],
      "nullable": true
    }
  },
  "required": [
    "order",
    "booking",
    "payment"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/orders/orderId_01/book" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"providerId":"prv_user_123","deliveryFeeKobo":150000,"paymentMethod":"kora","idempotencyKey":"idem_book_order_001","callbackUrl":"https://vokko.app/bookings/callback"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/orders/orderId_01/book`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "providerId": "prv_user_123",
    "deliveryFeeKobo": 150000,
    "paymentMethod": "kora",
    "idempotencyKey": "idem_book_order_001",
    "callbackUrl": "https://vokko.app/bookings/callback"
  } satisfies BookOrderDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerOrdersOrderIdBookResponse = await response.json();
```

---

### `GET /api/v1/customer/bookings`

List all customer bookings, price snapshots, and status histories

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerBookingsController.list`
- **TypeScript Response Type**: `GETCustomerBookingsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "items": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "history": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "items",
      "history",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/bookings" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/bookings`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerBookingsResponse = await response.json();
```

---

### `GET /api/v1/customer/bookings/:bookingId`

Get detailed booking, items, dispatches, and audit timeline

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerBookingsController.getOne`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `GETCustomerBookingsBookingIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "history": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "dispatches": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    }
  },
  "required": [
    "id",
    "$id",
    "items",
    "history",
    "dispatches"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/bookings/bookingId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/bookings/bookingId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerBookingsBookingIdResponse = await response.json();
```

---

### `POST /api/v1/customer/bookings/:bookingId/cancel`

Cancel an eligible booking and release reserved wallet funds

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerBookingsController.cancel`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTCustomerBookingsBookingIdCancelResponse`

**Request JSON Schema (CancelBookingDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "Customer unavailable for scheduled pickup window"
    }
  },
  "required": [
    "reason"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "refundReleased": {
      "type": "boolean"
    },
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "refundReleased",
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/bookings/bookingId_01/cancel" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Customer unavailable for scheduled pickup window"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/bookings/bookingId_01/cancel`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "Customer unavailable for scheduled pickup window"
  } satisfies CancelBookingDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerBookingsBookingIdCancelResponse = await response.json();
```

---

### `POST /api/v1/customer/bookings/:bookingId/disputes`

Open a dispute on a booking (immediately freezes provider earnings until resolved)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerBookingsController.openDispute`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTCustomerBookingsBookingIdDisputesResponse`

**Request JSON Schema (OpenDisputeDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "item_damaged"
    },
    "description": {
      "type": "string",
      "example": "Garment color bled during treatment."
    }
  },
  "required": [
    "reason",
    "description"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/bookings/bookingId_01/disputes" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"item_damaged","description":"Garment color bled during treatment."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/bookings/bookingId_01/disputes`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "item_damaged",
    "description": "Garment color bled during treatment."
  } satisfies OpenDisputeDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerBookingsBookingIdDisputesResponse = await response.json();
```

---

### `GET /api/v1/provider/bookings`

List all bookings assigned to the authenticated provider

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderBookingsController.list`
- **TypeScript Response Type**: `GETProviderBookingsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "items": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "history": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/AppwriteRow"
        }
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "items",
      "history",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/bookings" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/bookings`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderBookingsResponse = await response.json();
```

---

### `GET /api/v1/provider/bookings/:bookingId`

Inspect a specific provider booking and logistics state

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderBookingsController.getOne`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `GETProviderBookingsBookingIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "history": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "dispatches": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    }
  },
  "required": [
    "id",
    "$id",
    "items",
    "history",
    "dispatches"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/bookings/bookingId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/bookings/bookingId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderBookingsBookingIdResponse = await response.json();
```

---

### `POST /api/v1/provider/bookings/:bookingId/start-work`

Transition confirmed or picked-up booking into in_progress

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderBookingsController.startWork`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTProviderBookingsBookingIdStartWorkResponse`

**Request JSON Schema (ProviderJobTransitionDto):**
```json
{
  "type": "object",
  "properties": {
    "notes": {
      "type": "string",
      "example": "Started deep fabric treatment"
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/bookings/bookingId_01/start-work" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Started deep fabric treatment"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/bookings/bookingId_01/start-work`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "notes": "Started deep fabric treatment"
  } satisfies ProviderJobTransitionDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderBookingsBookingIdStartWorkResponse = await response.json();
```

---

### `POST /api/v1/provider/bookings/:bookingId/service-completed`

Mark provider service work completed prior to return logistics

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderBookingsController.serviceCompleted`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTProviderBookingsBookingIdServiceCompletedResponse`

**Request JSON Schema (ProviderJobTransitionDto):**
```json
{
  "type": "object",
  "properties": {
    "notes": {
      "type": "string",
      "example": "Started deep fabric treatment"
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/bookings/bookingId_01/service-completed" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Started deep fabric treatment"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/bookings/bookingId_01/service-completed`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "notes": "Started deep fabric treatment"
  } satisfies ProviderJobTransitionDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderBookingsBookingIdServiceCompletedResponse = await response.json();
```

---

### `POST /api/v1/provider/bookings/:bookingId/ready-for-return`

Mark completed service items as ready for second-leg return delivery

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderBookingsController.readyForReturn`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTProviderBookingsBookingIdReadyForReturnResponse`

**Request JSON Schema (ProviderJobTransitionDto):**
```json
{
  "type": "object",
  "properties": {
    "notes": {
      "type": "string",
      "example": "Started deep fabric treatment"
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/bookings/bookingId_01/ready-for-return" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Started deep fabric treatment"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/bookings/bookingId_01/ready-for-return`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "notes": "Started deep fabric treatment"
  } satisfies ProviderJobTransitionDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderBookingsBookingIdReadyForReturnResponse = await response.json();
```

---

### `POST /api/v1/provider/bookings/:bookingId/disputes`

Provider opens a dispute regarding booking or item condition (freezes earnings)

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderBookingsController.openDispute`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTProviderBookingsBookingIdDisputesResponse`

**Request JSON Schema (OpenDisputeDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "item_damaged"
    },
    "description": {
      "type": "string",
      "example": "Garment color bled during treatment."
    }
  },
  "required": [
    "reason",
    "description"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/bookings/bookingId_01/disputes" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"item_damaged","description":"Garment color bled during treatment."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/bookings/bookingId_01/disputes`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "item_damaged",
    "description": "Garment color bled during treatment."
  } satisfies OpenDisputeDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderBookingsBookingIdDisputesResponse = await response.json();
```

---

### `POST /api/v1/customer/payments/bookings/:bookingId/initialize`

Initialize Kora pay-in checkout for a confirmed order booking (tracks service, platform fee, and logistics allocations)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerPaymentsController.initializeBookingPayment`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTCustomerPaymentsBookingsBookingIdInitializeResponse`

**Request JSON Schema (InitBookingPaymentDto):**
```json
{
  "type": "object",
  "properties": {
    "idempotencyKey": {
      "type": "string",
      "example": "idem-bkg-pay-20261127-001"
    },
    "callbackUrl": {
      "type": "string",
      "example": "https://app.vokko.ng/orders/callback"
    }
  },
  "required": [
    "idempotencyKey"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/payments/bookings/bookingId_01/initialize" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey":"idem-bkg-pay-20261127-001","callbackUrl":"https://app.vokko.ng/orders/callback"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/payments/bookings/bookingId_01/initialize`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "idempotencyKey": "idem-bkg-pay-20261127-001",
    "callbackUrl": "https://app.vokko.ng/orders/callback"
  } satisfies InitBookingPaymentDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerPaymentsBookingsBookingIdInitializeResponse = await response.json();
```

---

### `POST /api/v1/customer/payments/fund-wallet`

Initialize a Kora wallet funding payment

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerPaymentsController.initializeFunding`
- **TypeScript Response Type**: `POSTCustomerPaymentsFundWalletResponse`

**Request JSON Schema (InitWalletFundingPaymentDto):**
```json
{
  "type": "object",
  "properties": {
    "amountKobo": {
      "type": "number",
      "description": "Funding amount in integer kobo",
      "example": 1000000
    },
    "idempotencyKey": {
      "type": "string",
      "example": "idem-pay-20261127-001"
    },
    "callbackUrl": {
      "type": "string",
      "example": "https://app.vokko.ng/wallet/callback"
    }
  },
  "required": [
    "amountKobo",
    "idempotencyKey"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/payments/fund-wallet" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"amountKobo":1000000,"idempotencyKey":"idem-pay-20261127-001","callbackUrl":"https://app.vokko.ng/wallet/callback"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/payments/fund-wallet`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "amountKobo": 1000000,
    "idempotencyKey": "idem-pay-20261127-001",
    "callbackUrl": "https://app.vokko.ng/wallet/callback"
  } satisfies InitWalletFundingPaymentDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerPaymentsFundWalletResponse = await response.json();
```

---

### `GET /api/v1/customer/payments/verify/:reference`

Verify a Kora payment reference (updates payment_state without falsely assuming immediate Kora settlement)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerPaymentsController.verify`
- **Path Parameters**: `reference`
- **TypeScript Response Type**: `GETCustomerPaymentsVerifyReferenceResponse`

**Success Response Schema (`200`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "alreadyVerified": {
          "type": "boolean"
        },
        "payment": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "verified": {
          "type": "null"
        },
        "status": {
          "type": "null"
        },
        "paymentState": {
          "type": "null"
        },
        "settlementState": {
          "type": "null"
        },
        "reference": {
          "type": "null"
        }
      },
      "required": [
        "alreadyVerified",
        "payment"
      ]
    },
    {
      "type": "object",
      "properties": {
        "verified": {
          "type": "boolean"
        },
        "status": {
          "type": "string"
        },
        "paymentState": {
          "type": "string",
          "enum": [
            "payment_initiated",
            "payment_successful",
            "payment_failed",
            "refunded",
            "partially_refunded"
          ],
          "example": "payment_initiated"
        },
        "settlementState": {
          "type": "string",
          "enum": [
            "unsettled",
            "funds_settled",
            "funds_available"
          ],
          "example": "unsettled"
        },
        "reference": {
          "type": "string"
        },
        "payment": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "alreadyVerified": {
          "type": "null"
        }
      },
      "required": [
        "verified",
        "status",
        "paymentState",
        "settlementState",
        "reference",
        "payment"
      ]
    },
    {
      "type": "object",
      "properties": {
        "verified": {
          "type": "boolean"
        },
        "status": {
          "type": "string",
          "enum": [
            "failed",
            "pending"
          ],
          "example": "failed"
        },
        "settlementState": {
          "type": "string",
          "enum": [
            "unsettled",
            "funds_settled",
            "funds_available"
          ],
          "example": "unsettled"
        },
        "reference": {
          "type": "string"
        },
        "alreadyVerified": {
          "type": "null"
        },
        "payment": {
          "type": "null"
        },
        "paymentState": {
          "type": "null"
        }
      },
      "required": [
        "verified",
        "status",
        "settlementState",
        "reference"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/payments/verify/reference_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/payments/verify/reference_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerPaymentsVerifyReferenceResponse = await response.json();
```

---

### `GET /api/v1/customer/payments/banks`

List supported Nigerian banks via Kora bank directory

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerPaymentsController.listBanks`
- **Query Parameters**:
  - `countryCode` (`string`, optional): Query filter
- **TypeScript Response Type**: `GETCustomerPaymentsBanksResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "slug": {
        "type": "string"
      },
      "code": {
        "type": "string"
      },
      "country": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "slug",
      "code"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/payments/banks?countryCode=NG" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/payments/banks?countryCode=NG`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerPaymentsBanksResponse = await response.json();
```

---

### `GET /api/v1/customer/payments`

List customer payment transaction records and settlement statuses

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerPaymentsController.list`
- **TypeScript Response Type**: `GETCustomerPaymentsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/payments" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/payments`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerPaymentsResponse = await response.json();
```

---

### `POST /api/v1/webhooks/payments/:providerName`

Receive signed Kora pay-in, settlement, and payout webhooks (x-korapay-signature verified with HMAC-SHA256)

- **Auth**: `hmac_signature`
- **Handler**: `PaymentWebhooksController.handleWebhook`
- **Path Parameters**: `providerName`
- **TypeScript Response Type**: `POSTWebhooksPaymentsProviderNameResponse`

**Request JSON Schema (PaymentWebhookPayloadDto):**
```json
{
  "type": "object",
  "properties": {
    "eventId": {
      "type": "string",
      "example": "evt_0192837465"
    },
    "eventType": {
      "type": "string",
      "example": "charge.success"
    },
    "event": {
      "type": "string",
      "description": "Official Kora webhook event key",
      "example": "charge.success"
    },
    "reference": {
      "type": "string",
      "example": "VOK-PAY-20261127-ABCD1234"
    },
    "data": {
      "type": "object",
      "example": {
        "reference": "VOK-PAY-20261127-ABCD1234",
        "amount": 5000,
        "status": "success"
      }
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "duplicateIgnored": {
          "type": "boolean"
        },
        "eventId": {
          "type": "string"
        },
        "processed": {
          "type": "null"
        },
        "reference": {
          "type": "null"
        },
        "eventType": {
          "type": "null"
        }
      },
      "required": [
        "duplicateIgnored",
        "eventId"
      ]
    },
    {
      "type": "object",
      "properties": {
        "processed": {
          "type": "boolean"
        },
        "eventId": {
          "type": "string"
        },
        "reference": {
          "type": "string"
        },
        "eventType": {
          "type": "string"
        },
        "duplicateIgnored": {
          "type": "null"
        }
      },
      "required": [
        "processed",
        "eventId",
        "reference",
        "eventType"
      ]
    },
    {
      "type": "object",
      "properties": {
        "processed": {
          "type": "boolean"
        },
        "eventId": {
          "type": "string"
        },
        "reference": {
          "type": "string"
        },
        "duplicateIgnored": {
          "type": "null"
        },
        "eventType": {
          "type": "null"
        }
      },
      "required": [
        "processed",
        "eventId",
        "reference"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/webhooks/payments/providerName_01" \
  -H "Content-Type: application/json" \
  -H "x-korapay-signature: <hmac_sha256_hex>" \
  -d '{"eventId":"evt_0192837465","eventType":"charge.success","event":"charge.success","reference":"VOK-PAY-20261127-ABCD1234","data":{"reference":"VOK-PAY-20261127-ABCD1234","amount":5000,"status":"success"}}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/webhooks/payments/providerName_01`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json",
    "x-korapay-signature": "<hmac_sha256_hex>"
  },
  body: JSON.stringify({
    "eventId": "evt_0192837465",
    "eventType": "charge.success",
    "event": "charge.success",
    "reference": "VOK-PAY-20261127-ABCD1234",
    "data": {
      "reference": "VOK-PAY-20261127-ABCD1234",
      "amount": 5000,
      "status": "success"
    }
  } satisfies PaymentWebhookPayloadDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTWebhooksPaymentsProviderNameResponse = await response.json();
```

---

### `POST /api/v1/customer/logistics/quotes`

Request delivery fee quotation and ETA from replaceable logistics adapter

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLogisticsController.requestQuote`
- **TypeScript Response Type**: `POSTCustomerLogisticsQuotesResponse`

**Request JSON Schema (RequestLogisticsQuoteDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "example": "bkg_0192837465"
    },
    "leg": {
      "type": "string",
      "enum": [
        "customer_to_provider",
        "provider_to_customer"
      ],
      "example": "customer_to_provider"
    }
  },
  "required": [
    "bookingId",
    "leg"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "quoteId": {
        "type": "string"
      },
      "providerName": {
        "type": "string"
      },
      "serviceLevel": {
        "type": "string"
      },
      "deliveryFeeKobo": {
        "type": "number"
      },
      "estimatedPickupAt": {
        "type": "string"
      },
      "estimatedDeliveryAt": {
        "type": "string"
      },
      "expiresAt": {
        "type": "string"
      }
    },
    "required": [
      "quoteId",
      "providerName",
      "serviceLevel",
      "deliveryFeeKobo",
      "estimatedPickupAt",
      "estimatedDeliveryAt",
      "expiresAt"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/logistics/quotes" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"bkg_0192837465","leg":"customer_to_provider"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/logistics/quotes`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "bkg_0192837465",
    "leg": "customer_to_provider"
  } satisfies RequestLogisticsQuoteDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerLogisticsQuotesResponse = await response.json();
```

---

### `POST /api/v1/customer/logistics/allocations/fund`

Fund a pickup or return logistics allocation from settled booking funds (must reach logistics_payment_successful before dispatch)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLogisticsController.fundAllocation`
- **TypeScript Response Type**: `POSTCustomerLogisticsAllocationsFundResponse`

**Request JSON Schema (FundLogisticsAllocationDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "example": "bkg_0192837465"
    },
    "leg": {
      "type": "string",
      "enum": [
        "customer_to_provider",
        "provider_to_customer"
      ],
      "example": "customer_to_provider"
    },
    "idempotencyKey": {
      "type": "string",
      "example": "idem-log-fund-20261127-001"
    },
    "amountKobo": {
      "type": "number",
      "description": "Optional allocation override in integer kobo (defaults to booking delivery_fee_kobo)",
      "example": 150000
    }
  },
  "required": [
    "bookingId",
    "leg",
    "idempotencyKey"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/logistics/allocations/fund" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"bkg_0192837465","leg":"customer_to_provider","idempotencyKey":"idem-log-fund-20261127-001","amountKobo":150000}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/logistics/allocations/fund`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "bkg_0192837465",
    "leg": "customer_to_provider",
    "idempotencyKey": "idem-log-fund-20261127-001",
    "amountKobo": 150000
  } satisfies FundLogisticsAllocationDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerLogisticsAllocationsFundResponse = await response.json();
```

---

### `POST /api/v1/customer/logistics/dispatches`

Create first-leg pickup dispatch (blocked unless payment_successful, settled funds, and funded logistics allocation exist)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLogisticsController.createDispatch`
- **TypeScript Response Type**: `POSTCustomerLogisticsDispatchesResponse`

**Request JSON Schema (CreateDispatchDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "example": "bkg_0192837465"
    },
    "leg": {
      "type": "string",
      "enum": [
        "customer_to_provider",
        "provider_to_customer"
      ],
      "example": "customer_to_provider"
    },
    "quoteId": {
      "type": "string",
      "example": "Q_customer_to_provider_12345"
    }
  },
  "required": [
    "bookingId",
    "leg",
    "quoteId"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "dispatch": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "allocation": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "rider": {
      "type": "object",
      "properties": {
        "externalRiderId": {
          "type": "string"
        },
        "name": {
          "type": "string"
        },
        "phone": {
          "type": "string",
          "nullable": true
        },
        "vehicleType": {
          "type": "string",
          "nullable": true
        },
        "vehiclePlate": {
          "type": "string",
          "nullable": true
        },
        "photoUrl": {
          "type": "string",
          "nullable": true
        }
      },
      "required": [
        "externalRiderId",
        "name",
        "phone",
        "vehicleType",
        "vehiclePlate",
        "photoUrl"
      ],
      "nullable": true
    }
  },
  "required": [
    "dispatch",
    "allocation",
    "rider"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/logistics/dispatches" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"bkg_0192837465","leg":"customer_to_provider","quoteId":"Q_customer_to_provider_12345"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/logistics/dispatches`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "bkg_0192837465",
    "leg": "customer_to_provider",
    "quoteId": "Q_customer_to_provider_12345"
  } satisfies CreateDispatchDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerLogisticsDispatchesResponse = await response.json();
```

---

### `POST /api/v1/customer/logistics/bookings/:bookingId/confirm-pickup`

Customer confirms rider picked up items (with optional one-time PIN)

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLogisticsController.confirmPickup`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse`

**Request JSON Schema (ConfirmPickupDto):**
```json
{
  "type": "object",
  "properties": {
    "pin": {
      "type": "string",
      "example": "4829"
    },
    "notes": {
      "type": "string",
      "example": "Handed 2 garment bags to rider Tunde."
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/logistics/bookings/bookingId_01/confirm-pickup" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"pin":"4829","notes":"Handed 2 garment bags to rider Tunde."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/logistics/bookings/bookingId_01/confirm-pickup`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "pin": "4829",
    "notes": "Handed 2 garment bags to rider Tunde."
  } satisfies ConfirmPickupDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse = await response.json();
```

---

### `POST /api/v1/customer/logistics/bookings/:bookingId/confirm-delivery`

Customer confirms receipt after delivery and places provider net earnings into the 24-hour payout hold window

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLogisticsController.confirmDelivery`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse`

**Request JSON Schema (ConfirmDeliveryDto):**
```json
{
  "type": "object",
  "properties": {
    "pin": {
      "type": "string",
      "example": "4829"
    },
    "notes": {
      "type": "string",
      "example": "All items received in clean condition."
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "booking": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "capture": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "earning": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "$id": {
                  "type": "string"
                },
                "created_at": {
                  "type": "string"
                },
                "updated_at": {
                  "type": "string"
                },
                "$createdAt": {
                  "type": "string"
                },
                "$updatedAt": {
                  "type": "string"
                },
                "$permissions": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "id",
                "$id"
              ]
            },
            "holdUntil": {
              "type": "string"
            },
            "transactionId": {
              "type": "null"
            },
            "reference": {
              "type": "null"
            }
          },
          "required": [
            "earning",
            "holdUntil"
          ]
        },
        {
          "type": "object",
          "properties": {
            "transactionId": {
              "type": "string"
            },
            "reference": {
              "type": "string"
            },
            "earning": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "$id": {
                  "type": "string"
                },
                "created_at": {
                  "type": "string"
                },
                "updated_at": {
                  "type": "string"
                },
                "$createdAt": {
                  "type": "string"
                },
                "$updatedAt": {
                  "type": "string"
                },
                "$permissions": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "id",
                "$id"
              ],
              "nullable": true
            },
            "holdUntil": {
              "type": "string"
            }
          },
          "required": [
            "transactionId",
            "reference",
            "earning",
            "holdUntil"
          ]
        }
      ]
    }
  },
  "required": [
    "booking",
    "capture"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/logistics/bookings/bookingId_01/confirm-delivery" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"pin":"4829","notes":"All items received in clean condition."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/logistics/bookings/bookingId_01/confirm-delivery`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "pin": "4829",
    "notes": "All items received in clean condition."
  } satisfies ConfirmDeliveryDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse = await response.json();
```

---

### `POST /api/v1/customer/logistics/dispatches/:dispatchId/cancel`

Cancel an active dispatch before pickup

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerLogisticsController.cancelDispatch`
- **Path Parameters**: `dispatchId`
- **TypeScript Response Type**: `POSTCustomerLogisticsDispatchesDispatchIdCancelResponse`

**Request JSON Schema (CancelDispatchDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "Customer rescheduled pickup."
    }
  },
  "required": [
    "reason"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/logistics/dispatches/dispatchId_01/cancel" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Customer rescheduled pickup."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/logistics/dispatches/dispatchId_01/cancel`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "Customer rescheduled pickup."
  } satisfies CancelDispatchDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerLogisticsDispatchesDispatchIdCancelResponse = await response.json();
```

---

### `POST /api/v1/provider/logistics/quotes`

Request second-leg return delivery quote when service is ready_for_return

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderLogisticsController.requestQuote`
- **TypeScript Response Type**: `POSTProviderLogisticsQuotesResponse`

**Request JSON Schema (RequestLogisticsQuoteDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "example": "bkg_0192837465"
    },
    "leg": {
      "type": "string",
      "enum": [
        "customer_to_provider",
        "provider_to_customer"
      ],
      "example": "customer_to_provider"
    }
  },
  "required": [
    "bookingId",
    "leg"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "quoteId": {
        "type": "string"
      },
      "providerName": {
        "type": "string"
      },
      "serviceLevel": {
        "type": "string"
      },
      "deliveryFeeKobo": {
        "type": "number"
      },
      "estimatedPickupAt": {
        "type": "string"
      },
      "estimatedDeliveryAt": {
        "type": "string"
      },
      "expiresAt": {
        "type": "string"
      }
    },
    "required": [
      "quoteId",
      "providerName",
      "serviceLevel",
      "deliveryFeeKobo",
      "estimatedPickupAt",
      "estimatedDeliveryAt",
      "expiresAt"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/logistics/quotes" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"bkg_0192837465","leg":"customer_to_provider"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/logistics/quotes`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "bkg_0192837465",
    "leg": "customer_to_provider"
  } satisfies RequestLogisticsQuoteDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderLogisticsQuotesResponse = await response.json();
```

---

### `POST /api/v1/provider/logistics/allocations/fund`

Verify and fund second-leg return logistics allocation from settled booking funds prior to return dispatch

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderLogisticsController.fundAllocation`
- **TypeScript Response Type**: `POSTProviderLogisticsAllocationsFundResponse`

**Request JSON Schema (FundLogisticsAllocationDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "example": "bkg_0192837465"
    },
    "leg": {
      "type": "string",
      "enum": [
        "customer_to_provider",
        "provider_to_customer"
      ],
      "example": "customer_to_provider"
    },
    "idempotencyKey": {
      "type": "string",
      "example": "idem-log-fund-20261127-001"
    },
    "amountKobo": {
      "type": "number",
      "description": "Optional allocation override in integer kobo (defaults to booking delivery_fee_kobo)",
      "example": 150000
    }
  },
  "required": [
    "bookingId",
    "leg",
    "idempotencyKey"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/logistics/allocations/fund" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"bkg_0192837465","leg":"customer_to_provider","idempotencyKey":"idem-log-fund-20261127-001","amountKobo":150000}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/logistics/allocations/fund`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "bkg_0192837465",
    "leg": "customer_to_provider",
    "idempotencyKey": "idem-log-fund-20261127-001",
    "amountKobo": 150000
  } satisfies FundLogisticsAllocationDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderLogisticsAllocationsFundResponse = await response.json();
```

---

### `POST /api/v1/provider/logistics/dispatches`

Create return delivery dispatch (requires ready_for_return, settled funds, and funded return allocation)

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderLogisticsController.createDispatch`
- **TypeScript Response Type**: `POSTProviderLogisticsDispatchesResponse`

**Request JSON Schema (CreateDispatchDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "example": "bkg_0192837465"
    },
    "leg": {
      "type": "string",
      "enum": [
        "customer_to_provider",
        "provider_to_customer"
      ],
      "example": "customer_to_provider"
    },
    "quoteId": {
      "type": "string",
      "example": "Q_customer_to_provider_12345"
    }
  },
  "required": [
    "bookingId",
    "leg",
    "quoteId"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "dispatch": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "allocation": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "rider": {
      "type": "object",
      "properties": {
        "externalRiderId": {
          "type": "string"
        },
        "name": {
          "type": "string"
        },
        "phone": {
          "type": "string",
          "nullable": true
        },
        "vehicleType": {
          "type": "string",
          "nullable": true
        },
        "vehiclePlate": {
          "type": "string",
          "nullable": true
        },
        "photoUrl": {
          "type": "string",
          "nullable": true
        }
      },
      "required": [
        "externalRiderId",
        "name",
        "phone",
        "vehicleType",
        "vehiclePlate",
        "photoUrl"
      ],
      "nullable": true
    }
  },
  "required": [
    "dispatch",
    "allocation",
    "rider"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/logistics/dispatches" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"bkg_0192837465","leg":"customer_to_provider","quoteId":"Q_customer_to_provider_12345"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/logistics/dispatches`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "bkg_0192837465",
    "leg": "customer_to_provider",
    "quoteId": "Q_customer_to_provider_12345"
  } satisfies CreateDispatchDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderLogisticsDispatchesResponse = await response.json();
```

---

### `POST /api/v1/provider/logistics/bookings/:bookingId/fallback-confirm-delivery`

Controlled provider delivery confirmation fallback when customer is unresponsive

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderLogisticsController.fallbackConfirm`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `POSTProviderLogisticsBookingsBookingIdFallbackConfirmDeliveryResponse`

**Request JSON Schema (FallbackDeliveryConfirmDto):**
```json
{
  "type": "object",
  "properties": {
    "notes": {
      "type": "string",
      "example": "Customer unresponsive after 24h post-delivery notification."
    }
  },
  "required": [
    "notes"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "booking": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "capture": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "earning": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "$id": {
                  "type": "string"
                },
                "created_at": {
                  "type": "string"
                },
                "updated_at": {
                  "type": "string"
                },
                "$createdAt": {
                  "type": "string"
                },
                "$updatedAt": {
                  "type": "string"
                },
                "$permissions": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "id",
                "$id"
              ]
            },
            "holdUntil": {
              "type": "string"
            },
            "transactionId": {
              "type": "null"
            },
            "reference": {
              "type": "null"
            }
          },
          "required": [
            "earning",
            "holdUntil"
          ]
        },
        {
          "type": "object",
          "properties": {
            "transactionId": {
              "type": "string"
            },
            "reference": {
              "type": "string"
            },
            "earning": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "$id": {
                  "type": "string"
                },
                "created_at": {
                  "type": "string"
                },
                "updated_at": {
                  "type": "string"
                },
                "$createdAt": {
                  "type": "string"
                },
                "$updatedAt": {
                  "type": "string"
                },
                "$permissions": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "id",
                "$id"
              ],
              "nullable": true
            },
            "holdUntil": {
              "type": "string"
            }
          },
          "required": [
            "transactionId",
            "reference",
            "earning",
            "holdUntil"
          ]
        }
      ]
    }
  },
  "required": [
    "booking",
    "capture"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/logistics/bookings/bookingId_01/fallback-confirm-delivery" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Customer unresponsive after 24h post-delivery notification."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/logistics/bookings/bookingId_01/fallback-confirm-delivery`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "notes": "Customer unresponsive after 24h post-delivery notification."
  } satisfies FallbackDeliveryConfirmDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderLogisticsBookingsBookingIdFallbackConfirmDeliveryResponse = await response.json();
```

---

### `POST /api/v1/webhooks/logistics`

Receive signed rider dispatch status and GPS updates from logistics API

- **Auth**: `hmac_signature`
- **Handler**: `LogisticsWebhookController.handleWebhook`
- **TypeScript Response Type**: `POSTWebhooksLogisticsResponse`

**Request JSON Schema (LogisticsWebhookDto):**
```json
{
  "type": "object",
  "properties": {
    "externalDispatchId": {
      "type": "string",
      "example": "EXT_VOK-DSP-20261125-001"
    },
    "status": {
      "type": "string",
      "example": "in_transit"
    },
    "description": {
      "type": "string",
      "example": "Rider picked up parcel from customer."
    },
    "latitude": {
      "type": "number",
      "example": 6.5244
    },
    "longitude": {
      "type": "number",
      "example": 3.3792
    }
  },
  "required": [
    "externalDispatchId",
    "status"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "updated": {
      "type": "boolean"
    },
    "dispatchId": {
      "type": "string"
    },
    "status": {
      "type": "string"
    },
    "paymentCapturedAutomatically": {
      "type": "boolean"
    }
  },
  "required": [
    "updated",
    "dispatchId",
    "status",
    "paymentCapturedAutomatically"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/webhooks/logistics" \
  -H "Content-Type: application/json" \
  -H "x-logistics-signature: <hmac_sha256_hex>" \
  -d '{"externalDispatchId":"EXT_VOK-DSP-20261125-001","status":"in_transit","description":"Rider picked up parcel from customer.","latitude":6.5244,"longitude":3.3792}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/webhooks/logistics`, {
  method: 'POST',
  headers: {
    "Content-Type": "application/json",
    "x-logistics-signature": "<hmac_sha256_hex>"
  },
  body: JSON.stringify({
    "externalDispatchId": "EXT_VOK-DSP-20261125-001",
    "status": "in_transit",
    "description": "Rider picked up parcel from customer.",
    "latitude": 6.5244,
    "longitude": 3.3792
  } satisfies LogisticsWebhookDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTWebhooksLogisticsResponse = await response.json();
```

---

### `GET /api/v1/customer/tracking/bookings/:bookingId`

Get simplified customer-facing rider ETA, coordinates, and Call/Chat availability

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerTrackingController.trackBooking`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `GETCustomerTrackingBookingsBookingIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "dispatchReference": {},
    "leg": {},
    "status": {},
    "riderName": {
      "type": "string"
    },
    "estimatedPickupArrival": {
      "nullable": true
    },
    "estimatedDeliveryArrival": {
      "nullable": true
    },
    "riderLocation": {
      "type": "object",
      "properties": {
        "latitude": {
          "type": "number",
          "nullable": true
        },
        "longitude": {
          "type": "number",
          "nullable": true
        },
        "updatedAt": {
          "type": "string",
          "nullable": true
        }
      },
      "required": [
        "latitude",
        "longitude",
        "updatedAt"
      ],
      "nullable": true
    },
    "callEnabled": {
      "type": "boolean"
    },
    "callPhoneNumber": {
      "type": "string",
      "nullable": true
    },
    "chatEnabled": {
      "type": "boolean"
    },
    "chatChannelId": {
      "type": "string",
      "nullable": true
    },
    "trackingUrl": {
      "type": "string",
      "nullable": true
    }
  },
  "required": [
    "dispatchReference",
    "leg",
    "status",
    "riderName",
    "estimatedPickupArrival",
    "estimatedDeliveryArrival",
    "riderLocation",
    "callEnabled",
    "callPhoneNumber",
    "chatEnabled",
    "chatChannelId",
    "trackingUrl"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/tracking/bookings/bookingId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/tracking/bookings/bookingId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerTrackingBookingsBookingIdResponse = await response.json();
```

---

### `GET /api/v1/provider/tracking/bookings/:bookingId`

Get pickup and return dispatch status, rider info, and tracking events

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderTrackingController.trackBooking`
- **Path Parameters**: `bookingId`
- **TypeScript Response Type**: `GETProviderTrackingBookingsBookingIdResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "rider": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": {}
        }
      },
      "events": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": {}
        }
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "rider",
      "events",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/tracking/bookings/bookingId_01" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/tracking/bookings/bookingId_01`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderTrackingBookingsBookingIdResponse = await response.json();
```

---

### `GET /api/v1/notifications/firebase-config`

Return public Firebase Web client configuration and service worker path for FCM token registration

- **Auth**: `public`
- **Handler**: `PublicNotificationsController.getFirebaseClientConfig`
- **TypeScript Response Type**: `GETNotificationsFirebaseConfigResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "projectId": {
      "type": "string",
      "nullable": true
    },
    "apiKey": {
      "type": "string",
      "nullable": true
    },
    "authDomain": {
      "type": "string",
      "nullable": true
    },
    "storageBucket": {
      "type": "string",
      "nullable": true
    },
    "messagingSenderId": {
      "type": "string",
      "nullable": true
    },
    "appId": {
      "type": "string",
      "nullable": true
    },
    "vapidKey": {
      "type": "string",
      "nullable": true
    },
    "serviceWorkerPath": {
      "type": "string"
    },
    "serverPushStatus": {
      "type": "string",
      "enum": [
        "configured",
        "not_configured"
      ],
      "example": "configured"
    },
    "authMode": {
      "type": "string",
      "enum": [
        "not_configured",
        "service_account",
        "adc"
      ],
      "example": "not_configured"
    }
  },
  "required": [
    "projectId",
    "apiKey",
    "authDomain",
    "storageBucket",
    "messagingSenderId",
    "appId",
    "vapidKey",
    "serviceWorkerPath",
    "serverPushStatus",
    "authMode"
  ]
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/notifications/firebase-config"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/notifications/firebase-config`, {
  method: 'GET',
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETNotificationsFirebaseConfigResponse = await response.json();
```

---

### `POST /api/v1/customer/notifications/devices`

Register or refresh a customer FCM device token

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerNotificationsController.registerDevice`
- **TypeScript Response Type**: `POSTCustomerNotificationsDevicesResponse`

**Request JSON Schema (RegisterDeviceTokenDto):**
```json
{
  "type": "object",
  "properties": {
    "deviceToken": {
      "type": "string",
      "example": "fcm-device-token-abc123"
    },
    "platform": {
      "type": "string",
      "enum": [
        "web",
        "android",
        "ios"
      ],
      "example": "web"
    },
    "appType": {
      "type": "string",
      "enum": [
        "customer",
        "provider",
        "admin"
      ],
      "example": "customer"
    }
  },
  "required": [
    "deviceToken",
    "platform",
    "appType"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/notifications/devices" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"deviceToken":"fcm-device-token-abc123","platform":"web","appType":"customer"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/notifications/devices`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "deviceToken": "fcm-device-token-abc123",
    "platform": "web",
    "appType": "customer"
  } satisfies RegisterDeviceTokenDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerNotificationsDevicesResponse = await response.json();
```

---

### `DELETE /api/v1/customer/notifications/devices`

Deactivate a customer FCM device token on logout or opt-out

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerNotificationsController.removeDevice`
- **TypeScript Response Type**: `DELETECustomerNotificationsDevicesResponse`

**Request JSON Schema (RemoveDeviceTokenDto):**
```json
{
  "type": "object",
  "properties": {
    "deviceToken": {
      "type": "string",
      "example": "fcm-device-token-abc123"
    }
  },
  "required": [
    "deviceToken"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "removed": {
      "type": "boolean"
    }
  },
  "required": [
    "removed"
  ]
}
```

**Example cURL Call:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/customer/notifications/devices" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"deviceToken":"fcm-device-token-abc123"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/notifications/devices`, {
  method: 'DELETE',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "deviceToken": "fcm-device-token-abc123"
  } satisfies RemoveDeviceTokenDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: DELETECustomerNotificationsDevicesResponse = await response.json();
```

---

### `POST /api/v1/customer/notifications/test-push`

Send a test FCM push notification to the authenticated customer active devices

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerNotificationsController.sendTestPush`
- **TypeScript Response Type**: `POSTCustomerNotificationsTestPushResponse`

**Request JSON Schema (SendTestPushDto):**
```json
{
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "example": "Vokko FCM Test"
    },
    "body": {
      "type": "string",
      "example": "Push notifications are active for your Vokko account."
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "notification": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "pushStatus": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string",
          "enum": [
            "not_configured",
            "failed",
            "sent",
            "partial_failure"
          ],
          "example": "not_configured"
        },
        "successCount": {
          "type": "number"
        },
        "failureCount": {
          "type": "number"
        },
        "invalidTokens": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "reason": {
          "type": "string"
        }
      },
      "required": [
        "status",
        "successCount",
        "failureCount",
        "invalidTokens"
      ]
    }
  },
  "required": [
    "notification",
    "pushStatus"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/notifications/test-push" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Vokko FCM Test","body":"Push notifications are active for your Vokko account."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/notifications/test-push`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "title": "Vokko FCM Test",
    "body": "Push notifications are active for your Vokko account."
  } satisfies SendTestPushDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerNotificationsTestPushResponse = await response.json();
```

---

### `GET /api/v1/customer/notifications`

List customer notification history

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerNotificationsController.list`
- **TypeScript Response Type**: `GETCustomerNotificationsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/notifications" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/notifications`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerNotificationsResponse = await response.json();
```

---

### `PATCH /api/v1/customer/notifications/:notificationId/read`

Mark a notification as read

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerNotificationsController.markRead`
- **Path Parameters**: `notificationId`
- **TypeScript Response Type**: `PATCHCustomerNotificationsNotificationIdReadResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/customer/notifications/notificationId_01/read" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/notifications/notificationId_01/read`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHCustomerNotificationsNotificationIdReadResponse = await response.json();
```

---

### `POST /api/v1/provider/notifications/devices`

Register or refresh a provider FCM device token

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderNotificationsController.registerDevice`
- **TypeScript Response Type**: `POSTProviderNotificationsDevicesResponse`

**Request JSON Schema (RegisterDeviceTokenDto):**
```json
{
  "type": "object",
  "properties": {
    "deviceToken": {
      "type": "string",
      "example": "fcm-device-token-abc123"
    },
    "platform": {
      "type": "string",
      "enum": [
        "web",
        "android",
        "ios"
      ],
      "example": "web"
    },
    "appType": {
      "type": "string",
      "enum": [
        "customer",
        "provider",
        "admin"
      ],
      "example": "customer"
    }
  },
  "required": [
    "deviceToken",
    "platform",
    "appType"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/notifications/devices" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"deviceToken":"fcm-device-token-abc123","platform":"web","appType":"customer"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/notifications/devices`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "deviceToken": "fcm-device-token-abc123",
    "platform": "web",
    "appType": "customer"
  } satisfies RegisterDeviceTokenDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderNotificationsDevicesResponse = await response.json();
```

---

### `DELETE /api/v1/provider/notifications/devices`

Deactivate a provider FCM device token

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderNotificationsController.removeDevice`
- **TypeScript Response Type**: `DELETEProviderNotificationsDevicesResponse`

**Request JSON Schema (RemoveDeviceTokenDto):**
```json
{
  "type": "object",
  "properties": {
    "deviceToken": {
      "type": "string",
      "example": "fcm-device-token-abc123"
    }
  },
  "required": [
    "deviceToken"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "removed": {
      "type": "boolean"
    }
  },
  "required": [
    "removed"
  ]
}
```

**Example cURL Call:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/provider/notifications/devices" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"deviceToken":"fcm-device-token-abc123"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/notifications/devices`, {
  method: 'DELETE',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "deviceToken": "fcm-device-token-abc123"
  } satisfies RemoveDeviceTokenDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: DELETEProviderNotificationsDevicesResponse = await response.json();
```

---

### `POST /api/v1/provider/notifications/test-push`

Send a test FCM push notification to the authenticated provider active devices

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderNotificationsController.sendTestPush`
- **TypeScript Response Type**: `POSTProviderNotificationsTestPushResponse`

**Request JSON Schema (SendTestPushDto):**
```json
{
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "example": "Vokko FCM Test"
    },
    "body": {
      "type": "string",
      "example": "Push notifications are active for your Vokko account."
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "notification": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "$id": {
          "type": "string"
        },
        "created_at": {
          "type": "string"
        },
        "updated_at": {
          "type": "string"
        },
        "$createdAt": {
          "type": "string"
        },
        "$updatedAt": {
          "type": "string"
        },
        "$permissions": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "id",
        "$id"
      ]
    },
    "pushStatus": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string",
          "enum": [
            "not_configured",
            "failed",
            "sent",
            "partial_failure"
          ],
          "example": "not_configured"
        },
        "successCount": {
          "type": "number"
        },
        "failureCount": {
          "type": "number"
        },
        "invalidTokens": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "reason": {
          "type": "string"
        }
      },
      "required": [
        "status",
        "successCount",
        "failureCount",
        "invalidTokens"
      ]
    }
  },
  "required": [
    "notification",
    "pushStatus"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/notifications/test-push" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Vokko FCM Test","body":"Push notifications are active for your Vokko account."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/notifications/test-push`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "title": "Vokko FCM Test",
    "body": "Push notifications are active for your Vokko account."
  } satisfies SendTestPushDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderNotificationsTestPushResponse = await response.json();
```

---

### `GET /api/v1/provider/notifications`

List provider notification history

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderNotificationsController.list`
- **TypeScript Response Type**: `GETProviderNotificationsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/notifications" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/notifications`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderNotificationsResponse = await response.json();
```

---

### `PATCH /api/v1/provider/notifications/:notificationId/read`

Mark a provider notification as read

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderNotificationsController.markRead`
- **Path Parameters**: `notificationId`
- **TypeScript Response Type**: `PATCHProviderNotificationsNotificationIdReadResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/provider/notifications/notificationId_01/read" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/notifications/notificationId_01/read`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHProviderNotificationsNotificationIdReadResponse = await response.json();
```

---

### `GET /api/v1/customer/reviews`

List reviews submitted by the customer

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerReviewsController.list`
- **TypeScript Response Type**: `GETCustomerReviewsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "provider": {
        "type": "object",
        "properties": {
          "user_id": {},
          "public_brand_name": {}
        },
        "required": [
          "user_id",
          "public_brand_name"
        ],
        "nullable": true
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "provider",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/customer/reviews" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/reviews`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETCustomerReviewsResponse = await response.json();
```

---

### `POST /api/v1/customer/reviews`

Submit a rating and review for a completed booking

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerReviewsController.create`
- **TypeScript Response Type**: `POSTCustomerReviewsResponse`

**Request JSON Schema (CreateReviewDto):**
```json
{
  "type": "object",
  "properties": {
    "bookingId": {
      "type": "string",
      "format": "uuid"
    },
    "rating": {
      "type": "number",
      "minimum": 1,
      "maximum": 5,
      "example": 5
    },
    "comment": {
      "type": "string",
      "example": "Clothes came back spotless and pressed right on schedule."
    }
  },
  "required": [
    "bookingId",
    "rating",
    "comment"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/reviews" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"bookingId":"vokko_6b07_001","rating":5,"comment":"Clothes came back spotless and pressed right on schedule."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/reviews`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "bookingId": "vokko_6b07_001",
    "rating": 5,
    "comment": "Clothes came back spotless and pressed right on schedule."
  } satisfies CreateReviewDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerReviewsResponse = await response.json();
```

---

### `POST /api/v1/customer/reviews/:reviewId/report`

Report an inappropriate review for moderation

- **Auth**: `bearer_jwt` | **Roles**: `customer`
- **Handler**: `CustomerReviewsController.report`
- **Path Parameters**: `reviewId`
- **TypeScript Response Type**: `POSTCustomerReviewsReviewIdReportResponse`

**Request JSON Schema (FlagReviewDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "Contains abusive or inaccurate claims."
    }
  },
  "required": [
    "reason"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/customer/reviews/reviewId_01/report" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Contains abusive or inaccurate claims."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/customer/reviews/reviewId_01/report`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "Contains abusive or inaccurate claims."
  } satisfies FlagReviewDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTCustomerReviewsReviewIdReportResponse = await response.json();
```

---

### `GET /api/v1/provider/reviews`

View ratings and reviews received by the provider

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderReviewsController.list`
- **TypeScript Response Type**: `GETProviderReviewsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "booking_id": {},
      "rating": {},
      "comment": {},
      "moderation_status": {},
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "booking_id",
      "rating",
      "comment",
      "moderation_status",
      "created_at"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/provider/reviews" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/reviews`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETProviderReviewsResponse = await response.json();
```

---

### `POST /api/v1/provider/reviews/:reviewId/report`

Flag an abusive or fraudulent review for admin moderation

- **Auth**: `bearer_jwt` | **Roles**: `individual_provider`, `company_provider`
- **Handler**: `ProviderReviewsController.report`
- **Path Parameters**: `reviewId`
- **TypeScript Response Type**: `POSTProviderReviewsReviewIdReportResponse`

**Request JSON Schema (FlagReviewDto):**
```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "example": "Contains abusive or inaccurate claims."
    }
  },
  "required": [
    "reason"
  ]
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/provider/reviews/reviewId_01/report" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Contains abusive or inaccurate claims."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/provider/reviews/reviewId_01/report`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "reason": "Contains abusive or inaccurate claims."
  } satisfies FlagReviewDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTProviderReviewsReviewIdReportResponse = await response.json();
```

---

### `PATCH /api/v1/admin/reviews/:reviewId/moderate`

Publish or hide a flagged review

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminReviewsController.moderate`
- **Path Parameters**: `reviewId`
- **TypeScript Response Type**: `PATCHAdminReviewsReviewIdModerateResponse`

**Request JSON Schema (ModerateReviewDto):**
```json
{
  "type": "object",
  "properties": {
    "moderationStatus": {
      "type": "string",
      "enum": [
        "published",
        "hidden"
      ],
      "example": "hidden"
    }
  },
  "required": [
    "moderationStatus"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/reviews/reviewId_01/moderate" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"moderationStatus":"hidden"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/reviews/reviewId_01/moderate`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "moderationStatus": "hidden"
  } satisfies ModerateReviewDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminReviewsReviewIdModerateResponse = await response.json();
```

---

### `GET /api/v1/admin/customers`

List registered customer profiles and account statuses

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listCustomers`
- **TypeScript Response Type**: `GETAdminCustomersResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "account": {
        "type": "object",
        "properties": {
          "email": {},
          "role": {},
          "account_status": {},
          "email_verified": {},
          "last_login_at": {
            "nullable": true
          }
        },
        "required": [
          "email",
          "role",
          "account_status",
          "email_verified",
          "last_login_at"
        ],
        "nullable": true
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "account",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/customers" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/customers`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminCustomersResponse = await response.json();
```

---

### `GET /api/v1/admin/providers`

List provider profiles including verification and private legal info

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listProviders`
- **TypeScript Response Type**: `GETAdminProvidersResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "legal": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "$id": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "updated_at": {
            "type": "string"
          },
          "$createdAt": {
            "type": "string"
          },
          "$updatedAt": {
            "type": "string"
          },
          "$permissions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "id",
          "$id"
        ],
        "nullable": true
      },
      "account": {
        "type": "object",
        "properties": {
          "email": {},
          "role": {},
          "account_status": {}
        },
        "required": [
          "email",
          "role",
          "account_status"
        ],
        "nullable": true
      },
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "legal",
      "account",
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/providers" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/providers`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminProvidersResponse = await response.json();
```

---

### `PATCH /api/v1/admin/providers/:providerId/verify`

Approve or reject provider verification status

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.verifyProvider`
- **Path Parameters**: `providerId`
- **TypeScript Response Type**: `PATCHAdminProvidersProviderIdVerifyResponse`

**Request JSON Schema (VerifyProviderDto):**
```json
{
  "type": "object",
  "properties": {
    "verificationStatus": {
      "type": "string",
      "enum": [
        "verified",
        "rejected"
      ]
    }
  },
  "required": [
    "verificationStatus"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/providers/providerId_01/verify" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"verificationStatus":"verified"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/providers/providerId_01/verify`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "verificationStatus": "verified"
  } satisfies VerifyProviderDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminProvidersProviderIdVerifyResponse = await response.json();
```

---

### `PATCH /api/v1/admin/accounts/:userId/status`

Suspend, reactivate, or deactivate a customer or provider account

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.updateAccountStatus`
- **Path Parameters**: `userId`
- **TypeScript Response Type**: `PATCHAdminAccountsUserIdStatusResponse`

**Request JSON Schema (UpdateAccountStatusDto):**
```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "active",
        "pending_verification",
        "suspended",
        "deactivated"
      ],
      "example": "suspended"
    },
    "reason": {
      "type": "string",
      "example": "Repeated policy violations."
    }
  },
  "required": [
    "status"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/accounts/userId_01/status" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"status":"suspended","reason":"Repeated policy violations."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/accounts/userId_01/status`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "status": "suspended",
    "reason": "Repeated policy violations."
  } satisfies UpdateAccountStatusDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminAccountsUserIdStatusResponse = await response.json();
```

---

### `GET /api/v1/admin/orders`

View all structured customer orders across the platform

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listOrders`
- **TypeScript Response Type**: `GETAdminOrdersResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/orders" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/orders`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminOrdersResponse = await response.json();
```

---

### `GET /api/v1/admin/bookings`

View all marketplace bookings

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listBookings`
- **TypeScript Response Type**: `GETAdminBookingsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/bookings" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/bookings`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminBookingsResponse = await response.json();
```

---

### `GET /api/v1/admin/wallet-transactions`

View wallet transactions and ledger activity

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listWalletTransactions`
- **TypeScript Response Type**: `GETAdminWalletTransactionsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/wallet-transactions" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/wallet-transactions`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminWalletTransactionsResponse = await response.json();
```

---

### `GET /api/v1/admin/payments`

View Kora payment gateway records and settlement states

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listPayments`
- **TypeScript Response Type**: `GETAdminPaymentsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/payments" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/payments`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminPaymentsResponse = await response.json();
```

---

### `POST /api/v1/admin/payments/:reference/confirm-settlement`

Confirm Kora settlement status (funds_settled / funds_available) for a successful pay-in

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.confirmSettlement`
- **Path Parameters**: `reference`
- **TypeScript Response Type**: `POSTAdminPaymentsReferenceConfirmSettlementResponse`

**Request JSON Schema (ConfirmSettlementDto):**
```json
{
  "type": "object",
  "properties": {
    "targetState": {
      "type": "string",
      "enum": [
        "funds_settled",
        "funds_available"
      ],
      "default": "funds_available"
    },
    "notes": {
      "type": "string",
      "example": "Confirmed Kora T+1 bank settlement batch"
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/payments/reference_01/confirm-settlement" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"targetState":"funds_settled","notes":"Confirmed Kora T+1 bank settlement batch"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/payments/reference_01/confirm-settlement`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "targetState": "funds_settled",
    "notes": "Confirmed Kora T+1 bank settlement batch"
  } satisfies ConfirmSettlementDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminPaymentsReferenceConfirmSettlementResponse = await response.json();
```

---

### `GET /api/v1/admin/payouts`

View provider bank payout records and transfer states

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listPayouts`
- **TypeScript Response Type**: `GETAdminPayoutsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/payouts" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/payouts`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminPayoutsResponse = await response.json();
```

---

### `POST /api/v1/admin/payouts/release-matured`

Release matured 24-hour held provider earnings where settlement is confirmed and no disputes are open

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.releaseMatured`
- **TypeScript Response Type**: `POSTAdminPayoutsReleaseMaturedResponse`

**Success Response Schema (`201`):**
```json
{
  "type": "object",
  "properties": {
    "released": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AppwriteRow"
      }
    },
    "blockedBySettlementDelay": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "frozenByDispute": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "stillOnHold": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "released",
    "blockedBySettlementDelay",
    "frozenByDispute",
    "stillOnHold"
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/payouts/release-matured" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/payouts/release-matured`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminPayoutsReleaseMaturedResponse = await response.json();
```

---

### `POST /api/v1/admin/payouts/:payoutId/retry`

Retry a failed provider Kora payout disbursement

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.retryPayout`
- **Path Parameters**: `payoutId`
- **TypeScript Response Type**: `POSTAdminPayoutsPayoutIdRetryResponse`

**Request JSON Schema (RetryPayoutAdminDto):**
```json
{
  "type": "object",
  "properties": {
    "idempotencyKey": {
      "type": "string",
      "example": "idem_admin_retry_001"
    }
  }
}
```

**Success Response Schema (`201`):**
```json
{
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "idempotentReplay": {
          "type": "boolean"
        },
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "null"
        }
      },
      "required": [
        "idempotentReplay",
        "payout"
      ]
    },
    {
      "type": "object",
      "properties": {
        "payout": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "$id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "updated_at": {
              "type": "string"
            },
            "$createdAt": {
              "type": "string"
            },
            "$updatedAt": {
              "type": "string"
            },
            "$permissions": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "id",
            "$id"
          ]
        },
        "gatewayResult": {
          "type": "object",
          "properties": {
            "reference": {
              "type": "string"
            },
            "externalTransferRef": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "paid",
                "failed",
                "processing"
              ],
              "example": "paid"
            },
            "feeKobo": {
              "type": "number"
            },
            "failureReason": {
              "type": "string"
            },
            "rawPayload": {
              "type": "object",
              "additionalProperties": {}
            }
          },
          "required": [
            "reference",
            "externalTransferRef",
            "status",
            "feeKobo",
            "rawPayload"
          ]
        },
        "idempotentReplay": {
          "type": "null"
        }
      },
      "required": [
        "payout",
        "gatewayResult"
      ]
    }
  ]
}
```

**Example cURL Call:**
```bash
curl -X POST "http://localhost:3000/api/v1/admin/payouts/payoutId_01/retry" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey":"idem_admin_retry_001"}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/payouts/payoutId_01/retry`, {
  method: 'POST',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "idempotencyKey": "idem_admin_retry_001"
  } satisfies RetryPayoutAdminDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: POSTAdminPayoutsPayoutIdRetryResponse = await response.json();
```

---

### `GET /api/v1/admin/dispatches`

View external logistics dispatches across all bookings

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listDispatches`
- **TypeScript Response Type**: `GETAdminDispatchesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/dispatches" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/dispatches`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminDispatchesResponse = await response.json();
```

---

### `GET /api/v1/admin/disputes`

View open and resolved booking disputes

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listDisputes`
- **TypeScript Response Type**: `GETAdminDisputesResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/disputes" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/disputes`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminDisputesResponse = await response.json();
```

---

### `PATCH /api/v1/admin/disputes/:disputeId/resolve`

Resolve an open dispute and unfreeze or reverse provider earnings

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.resolveDispute`
- **Path Parameters**: `disputeId`
- **TypeScript Response Type**: `PATCHAdminDisputesDisputeIdResolveResponse`

**Request JSON Schema (ResolveDisputeDto):**
```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "resolved_customer",
        "resolved_provider",
        "dismissed"
      ]
    },
    "resolutionNotes": {
      "type": "string",
      "example": "Refunded customer after inspecting delivery proof."
    }
  },
  "required": [
    "status",
    "resolutionNotes"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/admin/disputes/disputeId_01/resolve" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"status":"resolved_customer","resolutionNotes":"Refunded customer after inspecting delivery proof."}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/disputes/disputeId_01/resolve`, {
  method: 'PATCH',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "status": "resolved_customer",
    "resolutionNotes": "Refunded customer after inspecting delivery proof."
  } satisfies ResolveDisputeDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PATCHAdminDisputesDisputeIdResolveResponse = await response.json();
```

---

### `GET /api/v1/admin/settings`

List configurable platform settings (matching weights, fee bps, etc.)

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listSettings`
- **TypeScript Response Type**: `GETAdminSettingsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/settings" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/settings`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminSettingsResponse = await response.json();
```

---

### `PUT /api/v1/admin/settings/:key`

Update a configurable platform setting without redeploying

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.updateSetting`
- **Path Parameters**: `key`
- **TypeScript Response Type**: `PUTAdminSettingsKeyResponse`

**Request JSON Schema (UpdatePlatformSettingDto):**
```json
{
  "type": "object",
  "properties": {
    "value": {
      "type": "object",
      "example": {
        "category": 25,
        "distance": 25,
        "availability": 15,
        "rating": 15,
        "reliability": 10,
        "budget": 10
      }
    },
    "description": {
      "type": "string"
    },
    "isPublic": {
      "type": "boolean"
    }
  },
  "required": [
    "value"
  ]
}
```

**Success Response Schema (`200`):**
```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string"
    },
    "$id": {
      "type": "string"
    },
    "created_at": {
      "type": "string"
    },
    "updated_at": {
      "type": "string"
    },
    "$createdAt": {
      "type": "string"
    },
    "$updatedAt": {
      "type": "string"
    },
    "$permissions": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "id",
    "$id"
  ]
}
```

**Example cURL Call:**
```bash
curl -X PUT "http://localhost:3000/api/v1/admin/settings/key_01" \
  -H "Authorization: Bearer <appwrite_jwt>" \
  -H "Content-Type: application/json" \
  -d '{"value":{"category":25,"distance":25,"availability":15,"rating":15,"reliability":10,"budget":10},"description":"string","isPublic":true}'
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/settings/key_01`, {
  method: 'PUT',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    "value": {
      "category": 25,
      "distance": 25,
      "availability": 15,
      "rating": 15,
      "reliability": 10,
      "budget": 10
    },
    "description": "string",
    "isPublic": true
  } satisfies UpdatePlatformSettingDto),
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: PUTAdminSettingsKeyResponse = await response.json();
```

---

### `GET /api/v1/admin/audit-logs`

Review administrative and security audit logs

- **Auth**: `bearer_jwt` | **Roles**: `admin`
- **Handler**: `AdminController.listAuditLogs`
- **TypeScript Response Type**: `GETAdminAuditLogsResponse`

**Success Response Schema (`200`):**
```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "$id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      },
      "$createdAt": {
        "type": "string"
      },
      "$updatedAt": {
        "type": "string"
      },
      "$permissions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "id",
      "$id"
    ]
  }
}
```

**Example cURL Call:**
```bash
curl -X GET "http://localhost:3000/api/v1/admin/audit-logs" \
  -H "Authorization: Bearer <appwrite_jwt>"
```

**Example TypeScript `fetch` Call:**
```ts
const response = await fetch(`${API_BASE_URL}/api/v1/admin/audit-logs`, {
  method: 'GET',
  headers: {
    "Authorization": "Bearer <appwrite_jwt>"
  },
});
if (!response.ok) {
  const error: ApiErrorResponse = await response.json();
  throw error;
}
const data: GETAdminAuditLogsResponse = await response.json();
```

---
