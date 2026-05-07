import express from "express";
import { createServer as createViteServer } from "vite";
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import Database from "better-sqlite3";
import path from "path";
import bodyParser from "body-parser";
const db = new Database("integracion.db");
// Inicializar tablas
db.exec(`
  CREATE TABLE IF NOT EXISTS req_ws_procesamiento (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_proceso DATETIME DEFAULT CURRENT_TIMESTAMP,
    token_utilizado TEXT,
    payload_recibido TEXT,
    resultado_json TEXT
  );

  CREATE TABLE IF NOT EXISTS req_log_errores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_error DATETIME DEFAULT CURRENT_TIMESTAMP,
    metodo TEXT,
    mensaje_error TEXT,
    stack_trace TEXT
  );

  CREATE TABLE IF NOT EXISTS reqws_comprobante_cab (
    id_cab INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_comprobante TEXT,
    codigo_diario TEXT,
    descripcion TEXT,
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reqws_comprobante_det (
    id_det INTEGER PRIMARY KEY AUTOINCREMENT,
    id_cab INTEGER,
    detalle TEXT,
    monto REAL,
    tipo TEXT,
    codigo_cuenta TEXT,
    referencia TEXT,
    c_costos TEXT,
    FOREIGN KEY (id_cab) REFERENCES reqws_comprobante_cab(id_cab)
  );
`);
async function startServer() {
    const app = express();
    const PORT = 3000;
    app.use(bodyParser.text({ type: "text/xml" }));
    app.use(express.json());
    // Endpoint del WebService SOAP (.asmx)
    app.get("/WCFSSIAC/req_integracion.asmx", (req, res) => {
        if (req.query.wsdl !== undefined) {
            res.set("Content-Type", "text/xml");
            return res.send(`<?xml version="1.0" encoding="utf-8"?>
<wsdl:definitions xmlns:s="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/" xmlns:http="http://schemas.xmlsoap.org/wsdl/http/" xmlns:tns="http://tempuri.org/" xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/" targetNamespace="http://tempuri.org/">
  <wsdl:types>
    <s:schema elementFormDefault="qualified" targetNamespace="http://tempuri.org/">
      <s:element name="TransferInfo">
        <s:complexType>
          <s:sequence>
            <s:element minOccurs="0" maxOccurs="1" name="ReqTrxJMsg" type="s:string"/>
            <s:element minOccurs="0" maxOccurs="1" name="ReqToken" type="s:string"/>
          </s:sequence>
        </s:complexType>
      </s:element>
      <s:element name="TransferInfoResponse">
        <s:complexType>
          <s:sequence>
            <s:element minOccurs="0" maxOccurs="1" name="TransferInfoResult" type="s:string"/>
          </s:sequence>
        </s:complexType>
      </s:element>
      <s:element name="ConfigWS">
        <s:complexType>
          <s:sequence>
            <s:element minOccurs="0" maxOccurs="1" name="setConfigFile" type="s:string"/>
          </s:sequence>
        </s:complexType>
      </s:element>
      <s:element name="ConfigWSResponse">
        <s:complexType>
          <s:sequence>
            <s:element minOccurs="0" maxOccurs="1" name="ConfigWSResult" type="s:string"/>
          </s:sequence>
        </s:complexType>
      </s:element>
    </s:schema>
  </wsdl:types>
  <wsdl:message name="TransferInfoSoapIn"><wsdl:part name="parameters" element="tns:TransferInfo"/></wsdl:message>
  <wsdl:message name="TransferInfoSoapOut"><wsdl:part name="parameters" element="tns:TransferInfoResponse"/></wsdl:message>
  <wsdl:message name="ConfigWSSoapIn"><wsdl:part name="parameters" element="tns:ConfigWS"/></wsdl:message>
  <wsdl:message name="ConfigWSSoapOut"><wsdl:part name="parameters" element="tns:ConfigWSResponse"/></wsdl:message>
  <wsdl:portType name="req_integracionSoap">
    <wsdl:operation name="TransferInfo"><wsdl:input message="tns:TransferInfoSoapIn"/><wsdl:output message="tns:TransferInfoSoapOut"/></wsdl:operation>
    <wsdl:operation name="ConfigWS"><wsdl:input message="tns:ConfigWSSoapIn"/><wsdl:output message="tns:ConfigWSSoapOut"/></wsdl:operation>
  </wsdl:portType>
  <wsdl:binding name="req_integracionSoap" type="tns:req_integracionSoap">
    <soap:binding transport="http://schemas.xmlsoap.org/soap/http"/>
    <wsdl:operation name="TransferInfo"><soap:operation soapAction="http://tempuri.org/TransferInfo" style="document"/><wsdl:input><soap:body use="literal"/></wsdl:input><wsdl:output><soap:body use="literal"/></wsdl:output></wsdl:operation>
    <wsdl:operation name="ConfigWS"><soap:operation soapAction="http://tempuri.org/ConfigWS" style="document"/><wsdl:input><soap:body use="literal"/></wsdl:input><wsdl:output><soap:body use="literal"/></wsdl:output></wsdl:operation>
  </wsdl:binding>
  <wsdl:service name="req_integracion">
    <wsdl:port name="req_integracionSoap" binding="tns:req_integracionSoap"><soap:address location="${process.env.APP_URL}/WCFSSIAC/req_integracion.asmx"/></wsdl:port>
  </wsdl:service>
</wsdl:definitions>`);
        }
        res.status(405).send("Method Not Allowed. Use POST for SOAP requests.");
    });
    app.post("/WCFSSIAC/req_integracion.asmx", (req, res) => {
        const xml = req.body;
        const VALID_TOKEN = "QK6AJI6S7ETR0A6C";
        // Función para extraer valores de etiquetas XML de forma más segura
        const extractTag = (xmlStr, tagName) => {
            // Buscamos la etiqueta, pero priorizamos la que NO esté dentro de un CDATA si es posible
            // O simplemente tomamos la última ocurrencia que suele ser la del sobre SOAP real
            const regex = new RegExp(`<tem:${tagName}>(.*?)<\/tem:${tagName}>`, "g");
            let match;
            let lastValue = "";
            while ((match = regex.exec(xmlStr)) !== null) {
                lastValue = match[1];
            }
            return lastValue;
        };
        // Si el usuario pega un proyecto de SoapUI completo, intentamos extraer el CDATA del request
        let finalXml = xml;
        if (xml.includes("<con:soapui-project") && xml.includes("<![CDATA[")) {
            const cdataMatch = xml.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
            if (cdataMatch)
                finalXml = cdataMatch[1];
        }
        if (finalXml.includes("ConfigWS")) {
            const token = extractTag(finalXml, "setConfigFile");
            if (token === VALID_TOKEN || token === "gero et") { // "gero et" es el default de tu SoapUI
                return res.send(`
          <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
            <soap:Body>
              <ConfigWSResponse xmlns="http://tempuri.org/">
                <ConfigWSResult>AMBIENTE: PRODUCCION; DB: SSIAC_PROD; STATUS: ACTIVE</ConfigWSResult>
              </ConfigWSResponse>
            </soap:Body>
          </soap:Envelope>
        `);
            }
            return res.status(400).send("Invalid Token in ConfigWS");
        }
        if (finalXml.includes("TransferInfo")) {
            try {
                const jsonStr = extractTag(finalXml, "ReqTrxJMsg");
                const token = extractTag(finalXml, "ReqToken");
                if (token !== VALID_TOKEN) {
                    return res.send(`
            <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
              <soap:Body>
                <TransferInfoResponse xmlns="http://tempuri.org/">
                  <TransferInfoResult>{"codigo":1,"msgcode":"ERROR","detalle":"Token inválido: se recibió '${token}'"}</TransferInfoResult>
                </TransferInfoResponse>
              </soap:Body>
            </soap:Envelope>
          `);
                }
                const data = JSON.parse(jsonStr);
                // ... resto de la lógica de inserción ...
                // Inserción en DB (Transaccional)
                const insertCab = db.prepare("INSERT INTO reqws_comprobante_cab (fecha_comprobante, codigo_diario, descripcion) VALUES (?, ?, ?)");
                const insertDet = db.prepare("INSERT INTO reqws_comprobante_det (id_cab, detalle, monto, tipo, codigo_cuenta, referencia, c_costos) VALUES (?, ?, ?, ?, ?, ?, ?)");
                const logProc = db.prepare("INSERT INTO req_ws_procesamiento (token_utilizado, payload_recibido, resultado_json) VALUES (?, ?, ?)");
                const transaction = db.transaction((payload) => {
                    const info = insertCab.run(payload.maestro.fecha, payload.maestro.codigoDiario, payload.maestro.descripcion);
                    const idCab = info.lastInsertRowid;
                    for (const det of payload.maestro.detalle) {
                        insertDet.run(idCab, det.detalle, parseFloat(det.monto), det.tipo, det.codigoCuenta, det.referencia, det.cCostos);
                    }
                    logProc.run(token, jsonStr, "OK");
                });
                transaction(data);
                res.send(`
          <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
            <soap:Body>
              <TransferInfoResponse xmlns="http://tempuri.org/">
                <TransferInfoResult>{"codigo":0,"msgcode":"OK"}</TransferInfoResult>
              </TransferInfoResponse>
            </soap:Body>
          </soap:Envelope>
        `);
            }
            catch (err) {
                res.send(`
          <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
            <soap:Body>
              <TransferInfoResponse xmlns="http://tempuri.org/">
                <TransferInfoResult>{"codigo":1,"msgcode":"ERROR","detalle":"${err.message}"}</TransferInfoResult>
              </TransferInfoResponse>
            </soap:Body>
          </soap:Envelope>
        `);
            }
            return;
        }
        res.status(404).send("Method not found");
    });
    // API para que el Frontend vea los datos
    app.get("/api/data", (req, res) => {
        const cabeceras = db.prepare("SELECT * FROM reqws_comprobante_cab ORDER BY id_cab DESC").all();
        const logs = db.prepare("SELECT * FROM req_ws_procesamiento ORDER BY id DESC LIMIT 10").all();
        res.json({ cabeceras, logs });
    });
    if (process.env.NODE_ENV !== "production") {
        const vite = await createViteServer({
            configFile: false,
            root: process.cwd(),
            plugins: [react(), tailwindcss()],
            server: { middlewareMode: true },
            appType: "spa",
        });
        app.use(vite.middlewares);
    }
    else {
        const distPath = path.join(process.cwd(), "dist");
        app.use(express.static(distPath));
        app.get("*", (req, res) => res.sendFile(path.join(distPath, "index.html")));
    }
    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Servidor simulador .NET corriendo en http://localhost:${PORT}`);
    });
}
startServer();
