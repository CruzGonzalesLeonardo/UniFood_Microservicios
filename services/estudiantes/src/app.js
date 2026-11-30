const express = require('express');
const {
  crearEstudiante,
  obtenerEstudiantePorId,
  obtenerEstudiantePorCodigo,
  obtenerTodosLosEstudiantes
} = require('./db');
const { exportarRegistroAS3 } = require('./s3Exporter');

const app = express();
app.use(express.json());

// Endpoint de salud
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Endpoint para exportar masivamente los estudiantes a Amazon S3 (Data Lake)
app.post('/estudiantes/exportar-s3', async (_req, res) => {
  try {
    const lista = obtenerTodosLosEstudiantes();
    const exportados = [];

    for (const est of lista) {
      const resS3 = await exportarRegistroAS3('estudiantes', `est-${est.id}`, est);
      exportados.push({ id: est.id, s3: resS3 });
    }

    return res.status(200).json({
      mensaje: `Sincronización con S3 completada: ${exportados.length} estudiantes procesados`,
      total: exportados.length,
      detalles: exportados
    });
  } catch (error) {
    return res.status(500).json({
      error: 'ERROR_S3_EXPORT',
      message: 'Error al exportar lote de estudiantes a Amazon S3'
    });
  }
});

// Endpoint para registrar un nuevo estudiante
app.post('/estudiantes', async (req, res) => {
  const { nombres, apellidos, universidad, codigoUniversitario } = req.body || {};

  // Validación de campos requeridos
  if (
    typeof nombres !== 'string' || !nombres.trim() ||
    typeof apellidos !== 'string' || !apellidos.trim() ||
    typeof universidad !== 'string' || !universidad.trim() ||
    typeof codigoUniversitario !== 'string' || !codigoUniversitario.trim()
  ) {
    return res.status(400).json({
      error: 'CAMPOS_INVALIDOS',
      message: 'Los campos nombres, apellidos, universidad y codigoUniversitario son obligatorios.'
    });
  }

  // Validación de código universitario duplicado
  const existente = obtenerEstudiantePorCodigo(codigoUniversitario);
  if (existente) {
    return res.status(409).json({
      error: 'CODIGO_DUPLICADO',
      message: 'El código universitario ya se encuentra registrado.'
    });
  }

  try {
    const nuevoEstudiante = crearEstudiante({
      nombres,
      apellidos,
      universidad,
      codigoUniversitario
    });

    // Disparador de exportación a Amazon S3 (Data Lake)
    exportarRegistroAS3('estudiantes', `est-${nuevoEstudiante.id}`, nuevoEstudiante).catch(err => {
      console.error('[S3 Background Export Error]:', err.message);
    });

    return res.status(201).json(nuevoEstudiante);
  } catch (error) {
    return res.status(500).json({
      error: 'ERROR_SERVIDOR',
      message: 'Error interno al registrar el estudiante.'
    });
  }
});

// Endpoint para consultar un estudiante por id
app.get('/estudiantes/:id', (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(404).json({
      error: 'ESTUDIANTE_NO_ENCONTRADO',
      message: 'Estudiante no encontrado.'
    });
  }

  const estudiante = obtenerEstudiantePorId(id);
  if (!estudiante) {
    return res.status(404).json({
      error: 'ESTUDIANTE_NO_ENCONTRADO',
      message: 'Estudiante no encontrado.'
    });
  }

  return res.status(200).json(estudiante);
});

app.use((err, _req, res, _next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  res.status(status).json({
    error: status === 500 ? 'ERROR_SERVIDOR' : 'CAMPOS_INVALIDOS',
    message: status === 500 ? 'Error interno del servidor.' : 'Cuerpo JSON inválido.'
  });
});

module.exports = app;
