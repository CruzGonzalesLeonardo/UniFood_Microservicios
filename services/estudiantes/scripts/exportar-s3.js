// scripts/exportar-s3.js - Script de volcado masivo inicial hacia Amazon S3
const { initDb, obtenerTodosLosEstudiantes, cerrarDb } = require('../src/db');
const { exportarRegistroAS3 } = require('../src/s3Exporter');

async function main() {
  console.log('=== Iniciando volcado histórico de estudiantes a Amazon S3 ===');
  initDb();

  const estudiantes = obtenerTodosLosEstudiantes();
  console.log(`Total de estudiantes a exportar: ${estudiantes.length}`);

  let exitosos = 0;
  for (const est of estudiantes) {
    const res = await exportarRegistroAS3('estudiantes', `est-${est.id}`, est);
    if (res.uploaded || res.mocked) {
      exitosos++;
    }
  }

  console.log(`=== Proceso finalizado: ${exitosos}/${estudiantes.length} exportados exitosamente ===`);
  cerrarDb();
}

main().catch(err => {
  console.error('Error fatal al exportar a S3:', err);
  process.exit(1);
});
