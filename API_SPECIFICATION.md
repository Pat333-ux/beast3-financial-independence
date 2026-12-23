
openapi: 3.1.0

info:
  title: BEAST 3.0 Financial Independence API
  version: 1.0.0
  description: |
    Planned API contract for financial administration,
    accounting, budgeting, invoices, transaction records,
    payment-provider integrations, LUCR accounting references,
    and audit-event access.

    This specification describes intended interfaces.
    Endpoints must be implemented, tested, secured, and
    independently validated before production use.

servers:
  - url: https://api.example.org/api/v1
    description: Production URL placeholder
  - url: https://sandbox.example.org/api/v1
    description: Sandbox URL placeholder

tags:
  - name: System
  - name: Accounts
  - name: Accounting
  - name: Transactions
  - name: Budgets
  - name: Invoices
  - name: Providers
  - name: LUCR
  - name: Audit

security:
  - BearerAuth: []

paths:

  /health:
    get:
      tags: [System]
      summary: Check API health
      security: []
      responses:
        "200":
          description: API health response
          content:
            application/json:
              schema:
                type: object
                required: [status, version]
                properties:
                  status:
                    type: string
                    enum: [healthy, degraded]
                  version:
                    type: string
                  timestamp:
                    type: string
                    format: date-time

  /accounts:
    get:
      tags: [Accounts]
      summary: List authorized financial accounts
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200":
          description: Account collection
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/AccountList"
        "401":
          $ref: "#/components/responses/Unauthorized"
        "403":
          $ref: "#/components/responses/Forbidden"

    post:
      tags: [Accounts]
      summary: Create a financial account record
      parameters:
        - $ref: "#/components/parameters/IdempotencyKey"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/AccountCreate"
      responses:
        "201":
          description: Account record created
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Account"
        "400":
          $ref: "#/components/responses/BadRequest"
        "409":
          $ref: "#/components/responses/Conflict"

  /accounts/{accountId}:
    get:
      tags: [Accounts]
      summary: Retrieve an account record
      parameters:
        - $ref: "#/components/parameters/AccountId"
      responses:
        "200":
          description: Account details
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Account"
        "404":
          $ref: "#/components/responses/NotFound"

  /journal-entries:
    get:
      tags: [Accounting]
      summary: List journal entries
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
        - name: account_id
          in: query
          schema:
            type: string
        - name: from
          in: query
          schema:
            type: string
            format: date
        - name: to
          in: query
          schema:
            type: string
            format: date
      responses:
        "200":
          description: Journal entry collection
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/JournalEntryList"

    post:
      tags: [Accounting]
      summary: Submit a balanced journal entry
      description: |
        Journal entries must balance: total debits must equal
        total credits in the same currency. Posted entries
        must not be silently edited or deleted. Corrections
        should use reversing or adjusting entries.
      parameters:
        - $ref: "#/components/parameters/IdempotencyKey"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/JournalEntryCreate"
      responses:
        "201":
          description: Journal entry recorded
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/JournalEntry"
        "400":
          $ref: "#/components/responses/BadRequest"
        "409":
          $ref: "#/components/responses/Conflict"

  /transactions:
    get:
      tags: [Transactions]
      summary: List financial transactions
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
        - name: status
          in: query
          schema:
            type: string
            enum: [pending, completed, failed, reversed]
        - name: from
          in: query
          schema:
            type: string
            format: date
        - name: to
          in: query
          schema:
            type: string
            format: date
      responses:
        "200":
          description: Transaction collection
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/TransactionList"

    post:
      tags: [Transactions]
      summary: Record a financial transaction
      parameters:
        - $ref: "#/components/parameters/IdempotencyKey"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/TransactionCreate"
      responses:
        "201":
          description: Transaction recorded
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Transaction"
        "400":
          $ref: "#/components/responses/BadRequest"
        "409":
          $ref: "#/components/responses/Conflict"

  /budgets:
    get:
      tags: [Budgets]
      summary: List authorized budgets
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200":
          description: Budget collection
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/BudgetList"

    post:
      tags: [Budgets]
      summary: Create a budget
      parameters:
        - $ref: "#/components/parameters/IdempotencyKey"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/BudgetCreate"
      responses:
        "201":
          description: Budget created
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Budget"

  /invoices:
    get:
      tags: [Invoices]
      summary: List invoices
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
        - name: status
          in: query
          schema:
            type: string
            enum: [draft, issued, paid, overdue, void]
      responses:
        "200":
          description: Invoice collection
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/InvoiceList"

    post:
      tags: [Invoices]
      summary: Create an invoice record
      parameters:
        - $ref: "#/components/parameters/IdempotencyKey"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/InvoiceCreate"
      responses:
        "201":
          description: Invoice created
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Invoice"

  /providers:
    get:
      tags: [Providers]
      summary: List configured payment-provider integrations
      description: |
        Returns integration metadata and operational status.
        Never return credentials, private keys, access tokens,
        webhook secrets, or full payment-card information.
      responses:
        "200":
          description: Provider integration collection
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: "#/components/schemas/Provider"

  /lucr/transactions:
    get:
      tags: [LUCR]
      summary: List authorized LUCR transaction references
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200":
          description: LUCR transaction records
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/LucrTransactionList"

    post:
      tags: [LUCR]
      summary: Record a verified LUCR transaction reference
      description: |
        This endpoint records a verified token transaction
        reference. It does not mint, transfer, redeem, or
        guarantee the value of LUCR tokens.

        Blockchain verification and authorization must occur
        through separately implemented and tested services.
      parameters:
        - $ref: "#/components/parameters/IdempotencyKey"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/LucrTransactionCreate"
      responses:
        "201":
          description: LUCR reference recorded
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/LucrTransaction"
        "400":
          $ref: "#/components/responses/BadRequest"
        "409":
          $ref: "#/components/responses/Conflict"

  /audit/events:
    get:
      tags: [Audit]
      summary: Retrieve authorized audit events
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
        - name: event_type
          in: query
          schema:
            type: string
        - name: from
          in: query
          schema:
            type: string
            format: date-time
        - name: to
          in: query
          schema:
            type: string
            format: date-time
      responses:
        "200":
          description: Audit event collection
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/AuditEventList"
        "403":
          $ref: "#/components/responses/Forbidden"

components:

  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT

  parameters:
    Page:
      name: page
      in: query
      schema:
        type: integer
        minimum: 1
        default: 1

    PageSize:
      name: page_size
      in: query
      schema:
        type: integer
        minimum: 1
        maximum: 100
        default: 25

    IdempotencyKey:
      name: Idempotency-Key
      in: header
      required: true
      description: Unique key used to prevent duplicate write operations.
      schema:
        type: string
        minLength: 16
        maxLength: 128

    AccountId:
      name: accountId
      in: path
      required: true
      schema:
        type: string

  schemas:

    Money:
      type: object
      required: [amount, currency]
      properties:
        amount:
          type: string
          pattern: '^-?[0-9]+(\.[0-9]{1,8})?$'
          description: Decimal amount represented as a string.
        currency:
          type: string
          pattern: '^[A-Z]{3}$'
          description: ISO 4217 currency code where applicable.

    Account:
      type: object
      required: [id, name, account_type, currency, status]
      properties:
        id:
          type: string
        name:
          type: string
        account_type:
          type: string
          enum:
            - asset
            - liability
            - equity
            - revenue
            - expense
        currency:
          type: string
          pattern: '^[A-Z]{3}$'
        status:
          type: string
          enum: [active, inactive, restricted]
        created_at:
          type: string
          format: date-time

    AccountCreate:
      type: object
      required: [name, account_type, currency]
      properties:
        name:
          type: string
          minLength: 1
          maxLength: 120
        account_type:
          type: string
          enum:
            - asset
            - liability
            - equity
            - revenue
            - expense
        currency:
          type: string
          pattern: '^[A-Z]{3}$'

    JournalLine:
      type: object
      required: [account_id, debit, credit]
      properties:
        account_id:
          type: string
        debit:
          $ref: "#/components/schemas/Money"
        credit:
          $ref: "#/components/schemas/Money"
        description:
          type: string
          maxLength: 500

    JournalEntry:
      type: object
      required: [id, entry_date, lines, status]
      properties:
        id:
          type: string
        entry_date:
          type: string
          format: date
        description:
          type: string
        lines:
          type: array
          minItems: 2
          items:
            $ref: "#/components/schemas/JournalLine"
        status:
          type: string
          enum: [draft, posted, reversed]
        created_at:
          type: string
          format: date-time

    JournalEntryCreate:
      type: object
      required: [entry_date, description, lines]
      properties:
        entry_date:
          type: string
          format: date
        description:
          type: string
          maxLength: 500
        lines:
          type: array
          minItems: 2
          items:
            $ref: "#/components/schemas/JournalLine"

    Transaction:
      type: object
      required: [id, amount, status, created_at]
      properties:
        id:
          type: string
        amount:
          $ref: "#/components/schemas/Money"
        status:
          type: string
          enum: [pending, completed, failed, reversed]
        reference:
          type: string
        provider_reference:
          type: string
        description:
          type: string
        created_at:
          type: string
          format: date-time

    TransactionCreate:
      type: object
      required: [amount, description]
      properties:
        amount:
          $ref: "#/components/schemas/Money"
        description:
          type: string
          maxLength: 500
        reference:
          type: string
          maxLength: 128
        account_id:
          type: string

    Budget:
      type: object
      required: [id, name, allocated, period, status]
      properties:
        id:
          type: string
        name:
          type: string
        allocated:
          $ref: "#/components/schemas/Money"
        period:
          type: string
          enum: [monthly, quarterly, annual, custom]
        start_date:
          type: string
          format: date
        end_date:
          type: string
          format: date
        status:
          type: string
          enum: [draft, active, closed]

    BudgetCreate:
      type: object
      required: [name, allocated, period]
      properties:
        name:
          type: string
          maxLength: 120
        allocated:
          $ref: "#/components/schemas/Money"
        period:
          type: string
          enum: [monthly, quarterly, annual, custom]
        start_date:
          type: string
          format: date
        end_date:
          type: string
          format: date

    Invoice:
      type: object
      required: [id, invoice_number, total, status]
      properties:
        id:
          type: string
        invoice_number:
          type: string
        total:
          $ref: "#/components/schemas/Money"
        status:
          type: string
          enum: [draft, issued, paid, overdue, void]
        due_date:
          type: string
          format: date
        created_at:
          type: string
          format: date-time

    InvoiceCreate:
      type: object
      required: [invoice_number, total, due_date]
      properties:
        invoice_number:
          type: string
        total:
          $ref: "#/components/schemas/Money"
        due_date:
          type: string
          format: date
        description:
          type: string
          maxLength: 1000

    Provider:
      type: object
      required: [id, name, environment, status]
      properties:
        id:
          type: string
        name:
          type: string
        environment:
          type: string
          enum: [sandbox, production]
        status:
          type: string
          enum: [disabled, configured, operational, degraded]
        supported_operations:
          type: array
          items:
            type: string
            enum: [payment, refund, payout, status_lookup]

    LucrTransaction:
      type: object
      required: [id, transaction_hash, units, status]
      properties:
        id:
          type: string
        transaction_hash:
          type: string
        units:
          type: string
          pattern: '^[0-9]+(\.[0-9]+)?$'
          description: LUCR token units, not fiat currency.
        network:
          type: string
        status:
          type: string
          enum: [submitted, confirmed, failed, unverified]
        verified_at:
          type: string
          format: date-time

    LucrTransactionCreate:
      type: object
      required: [transaction_hash, units, network]
      properties:
        transaction_hash:
          type: string
        units:
          type: string
          pattern: '^[0-9]+(\.[0-9]+)?$'
        network:
          type: string

    AuditEvent:
      type: object
      required: [id, event_type, timestamp]
      properties:
        id:
          type: string
        event_type:
          type: string
        actor_id:
          type: string
        resource_type:
          type: string
        resource_id:
          type: string
        timestamp:
          type: string
          format: date-time
        correlation_id:
          type: string
        integrity_reference:
          type: string

    AccountList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/Account"

    JournalEntryList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/JournalEntry"

    TransactionList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/Transaction"

    BudgetList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/Budget"

    InvoiceList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/Invoice"

    LucrTransactionList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/LucrTransaction"

    AuditEventList:
      allOf:
        - $ref: "#/components/schemas/PaginatedResponse"
        - type: object
          properties:
            data:
              type: array
              items:
                $ref: "#/components/schemas/AuditEvent"

    PaginatedResponse:
      type: object
      required: [data, pagination]
      properties:
        data:
          type: array
          items: {}
        pagination:
          type: object
          required: [page, page_size, total]
          properties:
            page:
              type: integer
            page_size:
              type: integer
            total:
              type: integer

    Error:
      type: object
      required: [error, message]
      properties:
        error:
          type: string
        message:
          type: string
        request_id:
          type: string
        details:
          type: object
          additionalProperties: true

  responses:
    BadRequest:
      description: Invalid request
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/Error"

    Unauthorized:
      description: Authentication required or invalid
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/Error"

    Forbidden:
      description: Authenticated caller lacks permission
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/Error"

    NotFound:
      description: Resource not found
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/Error"

    Conflict:
      description: Duplicate or conflicting operation
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/Error"

security:
  - BearerAuth: []
