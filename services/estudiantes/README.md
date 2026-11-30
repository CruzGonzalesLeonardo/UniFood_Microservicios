# Microservicio de Estudiantes - UniFood

Responsable: **Jose Leonardo Cruz Gonzales**  
Puerto por defecto: `3001`  
Runtime: Node.js 24 (`node:24-alpine`)  
Persistencia: SQLite (`node:sqlite` nativo)  
Integración Cloud: **Amazon S3 (Data Lake)** & **Amazon Athena**

---

## 1. Descripción

Este microservicio se encarga del registro y consulta de los datos de estudiantes universitarios para el sistema **UniFood**. Es consumido por los microservicios de **Validación Universitaria** (puerto 3002) y **Pedidos** (puerto 3004), y exporta automáticamente sus registros a un **Data Lake en Amazon S3** para análisis analítico mediante consultas SQL serverless con **Amazon Athena**.

---

## 2. Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `PORT` | Puerto HTTP donde escucha el servicio | `3001` |
| `DB_PATH` | Ruta absoluta o relativa del archivo SQLite | `/app/data/estudiantes.sqlite` (Docker) o `data/estudiantes.sqlite` (local) |
| `S3_BUCKET_NAME` | Nombre del bucket central de Amazon S3 | *Opcional en dev/test* (`unifood-datalake-<ID>-2026`) |
| `AWS_REGION` | Región de AWS | `us-east-1` |
| `AWS_ACCESS_KEY_ID` | Clave de acceso AWS (Learner Lab) | *Variable de entorno AWS* |
| `AWS_SECRET_ACCESS_KEY` | Clave secreta AWS (Learner Lab) | *Variable de entorno AWS* |
| `AWS_SESSION_TOKEN` | Token de sesión temporal AWS (Learner Lab) | *Variable de entorno AWS* |

---

## 3. Endpoints y Contratos API

### 3.1 Verificación de Salud
* **Ruta:** `GET /health`
* **Código de respuesta:** `200 OK`
* **Respuesta:**
  ```json
  {
    "status": "ok"
  }
  ```

### 3.2 Registro de Estudiante
* **Ruta:** `POST /estudiantes`
* **Cabecera:** `Content-Type: application/json`
* **Cuerpo de solicitud (JSON):**
  ```json
  {
    "nombres": "Jose Leonardo",
    "apellidos": "Cruz Gonzales",
    "universidad": "Universidad Continental",
    "codigoUniversitario": "U20261001"
  }
  ```
* **Comportamiento Cloud:** Además de almacenar el registro en la base de datos local SQLite, dispara la exportación asíncrona hacia Amazon S3 en la ruta:
  `s3://<S3_BUCKET_NAME>/estudiantes/est-<id>-<timestamp>.json`
* **Códigos de respuesta:**
  * `201 Created`: Estudiante registrado satisfactoriamente.
    ```json
    {
      "id": 1,
      "nombres": "Jose Leonardo",
      "apellidos": "Cruz Gonzales",
      "universidad": "Universidad Continental",
      "codigoUniversitario": "U20261001"
    }
    ```
  * `400 Bad Request`: Campos obligatorios vacíos o faltantes.
    ```json
    {
      "error": "CAMPOS_INVALIDOS",
      "message": "Los campos nombres, apellidos, universidad y codigoUniversitario son obligatorios."
    }
    ```
  * `409 Conflict`: Código universitario duplicado.
    ```json
    {
      "error": "CODIGO_DUPLICADO",
      "message": "El código universitario ya se encuentra registrado."
    }
    ```

### 3.3 Consulta de Estudiante por ID
* **Ruta:** `GET /estudiantes/:id`
* **Códigos de respuesta:**
  * `200 OK`: Estudiante encontrado.
  * `404 Not Found`: Estudiante no existe o ID inválido.

### 3.4 Sincronización Masiva hacia S3 (Data Lake)
* **Ruta:** `POST /estudiantes/exportar-s3`
* **Descripción:** Lee todos los estudiantes registrados en SQLite y los exporta a Amazon S3 para poblar el catálogo de Athena.
* **Códigos de respuesta:**
  * `200 OK`: Sincronización completada.
    ```json
    {
      "mensaje": "Sincronización con S3 completada: 5 estudiantes procesados",
      "total": 5,
      "detalles": [...]
    }
    ```

---

## 4. Integración con Amazon Athena (Consultas BI)

En Amazon Athena, los archivos JSON depositados en la carpeta `estudiantes/` se consultan mediante la siguiente tabla externa (OpenX JsonSerDe):

```sql
CREATE EXTERNAL TABLE unifood_analytics_db.estudiantes (
    id INT, 
    nombres STRING, 
    apellidos STRING, 
    universidad STRING, 
    codigoUniversitario STRING
) 
ROW FORMAT SERDE 'org.openx.data.jsonserde.JsonSerDe'
LOCATION 's3://unifood-datalake-<ACCOUNT_ID>-2026/estudiantes/';
```

---

## 5. Scripts de Utilidad

* **Ejecutar pruebas unitarias (con modo mock para S3):**
  ```bash
  npm test
  ```
* **Ejecutar volcado manual a S3 desde la terminal:**
  ```bash
  npm run export:s3
  ```
