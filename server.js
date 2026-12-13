const express = require('express');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const REPO_OWNER = 'marcosfree230-ops';
const REPO_NAME = 'entrega-keys-12';
const FILE_PATH = 'keys.json';
const RUTA_VERIFICADA = '/verificado-prod12';

let cola = Promise.resolve();

app.use(express.static(path.join(__dirname, 'public')));

// Bloqueo de acceso directo en la raíz
app.get('/', (req, res) => {
  res.status(403).sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Ruta de verificación tras completar el acortador
app.get(RUTA_VERIFICADA, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Endpoint interno que entrega y borra 1 key en GitHub
app.get('/api/obtener-key', (req, res) => {
  const referer = req.get('Referer') || '';
  if (!referer.includes(RUTA_VERIFICADA)) {
    return res.status(403).json({ error: 'Acceso no autorizado. Completa el acortador primero.' });
  }

  cola = cola
    .then(async () => {
      const url = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`;
      const headers = {
        Authorization: `token ${GITHUB_TOKEN}`,
        Accept: 'application/vnd.github.v3+json'
      };

      const respuesta = await axios.get(url, { headers });
      const contenido = Buffer.from(respuesta.data.content, 'base64').toString('utf8');
      const keys = JSON.parse(contenido);

      if (!Array.isArray(keys) || keys.length === 0) {
        return res.json({ sinStock: true });
      }

      const keyEntregada = keys.shift();
      const nuevoContenido = Buffer.from(JSON.stringify(keys, null, 2)).toString('base64');

      await axios.put(
        url,
        {
          message: `Key entregada (${keys.length} restantes)`,
          content: nuevoContenido,
          sha: respuesta.data.sha
        },
        { headers }
      );

      res.json({ key: keyEntregada });
    })
    .catch((err) => {
      console.error('Error en GitHub:', err.message);
      res.status(500).json({ error: 'Error al obtener la key.' });
    });
});

app.listen(PORT, () => {
  console.log(`Servidor entrega-keys-12 corriendo en puerto ${PORT}`);
});
