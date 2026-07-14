# JSON Blob Application Architecture

## High-Level Architecture

``` text
                Client
                   │
            REST API / GraphQL
                   │
        Authentication (Optional)
                   │
          JSON Blob Service
                   │
        ┌──────────┴──────────┐
        │                     │
    Metadata DB          Blob Storage
   (MongoDB/D1)      (MongoDB/S3/R2/File)
```

## Data Model

``` json
{
  "_id": "686fd81a",
  "name": "User Preferences",
  "key": "user-preferences",
  "data": {
    "theme": "dark",
    "language": "en",
    "notifications": true
  },
  "version": 5,
  "createdAt": "2026-07-14T10:00:00Z",
  "updatedAt": "2026-07-14T10:30:00Z"
}
```

## API Design

### Create Blob

`POST /blobs`

Request

``` json
{
  "name": "Settings",
  "data": {
    "theme": "dark"
  }
}
```

Response

``` json
{
  "id":"abc123",
  "key":"settings",
  "version":1
}
```

### Get Blob

`GET /blobs/:id`

### Update Blob

`POST /blobs/:id/update`

Increment the version on every update.

### Partial Update

`POST /blobs/:id/patch`

Merge the incoming JSON with the existing document.

### Delete

`POST /blobs/:id/delete`

### List

`GET /blobs`

## MongoDB Schema

``` ts
const BlobSchema = new Schema({
    key: {
        type: String,
        unique: true
    },
    name: String,
    data: Schema.Types.Mixed,
    version: {
        type: Number,
        default: 1
    }
}, {
    timestamps: true
});
```

## Folder Structure

``` text
src/
├── routes/
│   └── blob.route.ts
├── controllers/
│   └── blob.controller.ts
├── services/
│   └── blob.service.ts
├── models/
│   └── blob.model.ts
├── middleware/
│   └── auth.ts
└── utils/
```

## Service Layer

-   createBlob()
-   getBlob()
-   updateBlob()
-   patchBlob()
-   deleteBlob()
-   listBlobs()

## Validation

``` ts
Joi.object({
    name: Joi.string().required(),
    data: Joi.object().required()
})
```

Or accept any JSON:

``` ts
Joi.any()
```

## Optional Features

-   Version history (`BlobHistory` collection)
-   TTL/Expiry (`expiresAt` + MongoDB TTL index)
-   Public/Private blobs
-   Read-only blobs
-   Tags and search
-   JWT authentication
-   Redis caching
-   Cloudflare R2 for large blobs
-   JSON Schema validation
-   API keys
-   Rate limiting
-   Compression
-   Encryption at rest
-   Audit logs
-   Diff viewer
-   Import/Export
-   Webhooks

## Recommended Tech Stack

-   **Backend:** Node.js + TypeScript + Express (or Hono)
-   **Database:** MongoDB
-   **Validation:** Joi or Zod
-   **Authentication:** JWT
-   **Caching:** Redis (optional)
-   **Large Blob Storage:** Cloudflare R2 (optional)

## Typical Workflow

1.  `POST /blobs`
2.  Blob created (Version 1)
3.  `GET /blobs/{id}`
4.  `POST /blobs/{id}/update`
5.  Version increments
6.  View history via `GET /blobs/{id}/history`
