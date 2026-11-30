// s3Exporter.js - Módulo reutilizable de exportación a Amazon S3 (Data Lake UniFood)
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const REGION = process.env.AWS_REGION || 'us-east-1';
const BUCKET_NAME = process.env.S3_BUCKET_NAME;

const s3Client = new S3Client({ region: REGION });

async function exportarRegistroAS3(carpeta, prefijoArchivo, datosObj) {
  // 1. Evitar fallos en GitHub Actions (CI) o ejecuciones sin bucket configurado
  if (process.env.NODE_ENV === 'test' || !BUCKET_NAME) {
    console.log(`[S3 Mock] Omitiendo subida real en entorno local/CI (${carpeta}/${prefijoArchivo})`);
    return { mocked: true };
  }

  const key = `${carpeta}/${prefijoArchivo}-${Date.now()}.json`;

  // 2. Serializar en una sola línea (sin pretty-print) para compatibilidad con Athena JsonSerDe
  const body = JSON.stringify(datosObj);

  try {
    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: body,
      ContentType: 'application/json'
    });

    await s3Client.send(command);
    console.log(`[S3 OK] Registro exportado a s3://${BUCKET_NAME}/${key}`);
    return { uploaded: true, key };
  } catch (error) {
    console.error(`[S3 ERROR] No se pudo subir ${key}:`, error.message);
    return { uploaded: false, error: error.message };
  }
}

module.exports = { exportarRegistroAS3 };
