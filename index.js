const express = require('express');
const axios = require('axios').default;
const cors = require('cors')
const bodyParser = require('body-parser')
const multer = require('multer');
const upload = multer();

require('dotenv').config()

const app = express();
const port = 8080;
const appName = 'API Proxy';

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(upload.array());

app.use(cors({
  origin: '*',
  methods: ['*'],
  allowedHeaders: ['*'],
}));

const client = axios.create({
  baseURL: process.env.API_HOST,
  timeout: 600 * 1000,
});

function buildRemoteRequestHeaders(req) {
  const headers = {
    accept: 'application/json',
  };
  const allowedPassHeaderKeys = [
    'accept',
    'content-type',
    'x-api-token',
    'x-device-platform',
    'x-local-timezone',
    'x-app-version',
  ];
  Object.keys(req.headers).forEach((key) => {
    if (allowedPassHeaderKeys.includes(key)) {
      headers[key] = req.headers[key];
    }
  });

  return headers;
}

function writeHttpLog(req, res) {
  if (['info', 'error', 'debug'].includes(process.env.DEBUG_LEVEL)) {
    const reqMethod = req.method;
    let logText = '';
    if (['error', 'debug'].includes(process.env.DEBUG_LEVEL)) {
      logText += "\n";
    }
    if (['debug'].includes(process.env.DEBUG_LEVEL)) {
      logText += "\n";
    }
    logText += '--> ';
    if (res?.status) {
      logText += res?.status;
      logText += ' | ';
    }
    logText += reqMethod;
    logText += ' |';
    logText += ' Url: ' + req.url;
    if (['error', 'debug'].includes(process.env.DEBUG_LEVEL)) {
      if (req?.headers && typeof req?.headers === 'object') {
        logText += "\n";
        logText += ' Headers: ';
        logText += "\n";
        logText += JSON.stringify(req.headers);
      }
      if (req?.body && typeof req?.body === 'object') {
        logText += "\n";
        logText += ' Body: ';
        logText += "\n";
        logText += JSON.stringify(req.body);
      }
    }
    if (['debug'].includes(process.env.DEBUG_LEVEL)) {
      if (res?.data && typeof res?.data === 'object') {
        logText += "\n";
        logText += ' Response Data: ';
        logText += "\n";
        logText += JSON.stringify(res.data);
      }
      if (res?.body && res?.body) {
        logText += "\n";
        logText += ' Response Body: ';
        logText += "\n";
        try {
          logText += JSON.stringify(res.body);
        } catch (e) {
          logText += res.body;
        }
      }
    }
    console.log(logText);
  }
}

async function resolveRemoteUrl(req, res, next) {
  const headers = buildRemoteRequestHeaders(req);
  const reqMethod = req.method;
  const requestConfig = {
    method: reqMethod,
    url: req.url,
    headers: headers,
  };
  if (req.query && typeof req.query === 'object') {
    requestConfig.params = req.query;
  }
  if (req.body && typeof req.body === 'object') {
    requestConfig.data = req.body ?? {};
  }
  try {
    const response = await client.request(requestConfig);
    writeHttpLog(req, response);
    res.status(response.status).send(response.data);
  } catch (error) {
    if (error.response && process.env.DEBUG_LEVEL === 'error') {
      writeHttpLog(req, error.response);
    } else {
      console.log(`Error: ReqUrl ${req.url} | LocalError: ${error.message}`);
    }
    next();
  }
}

app.use(bodyParser.json(), async function(req, res, next) {
  if (req.url !== '/') {
    resolveRemoteUrl(req, res, next);
  } else {
    next();
  }
});

app.get('/', (req, res) => {
  console.log(req.data, req.body);
  res.send(`Welcome to ${appName}!`);
});

app.post('/', bodyParser.json(), (req, res) => {
  console.log(req.data, req.body);
  res.send(`Post Welcome to ${appName}!`);
});

app.listen(port, () => {
  console.log(`${appName} listening on port ${port}`);
});
