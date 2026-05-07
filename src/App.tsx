import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Activity, 
  Database, 
  Send, 
  Terminal, 
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function App() {
  const [activeTab, setActiveTab] = useState<'tester' | 'monitor'>('tester');
  const [logs, setLogs] = useState<any[]>([]);
  const [cabeceras, setCabeceras] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [soapResponse, setSoapResponse] = useState<string | null>(null);

  const [jsonPayload, setJsonPayload] = useState(JSON.stringify({
    "maestro": {
      "fecha": "22/05/2023",
      "codigoDiario": "27",
      "descripcion": "Carga masiva de nómina Mayo",
      "detalle": [
        {
          "detalle": "Sueldos y Salarios",
          "monto": "15000.25",
          "tipo": "H",
          "codigoCuenta": "4444555",
          "referencia": "NOM-001",
          "cCostos": "ADM-01"
        },
        {
          "detalle": "Banco Central",
          "monto": "15000.25",
          "tipo": "D",
          "codigoCuenta": "1110001",
          "referencia": "NOM-001",
          "cCostos": "ADM-01"
        }
      ]
    }
  }, null, 2));

  const loadMonitorData = async () => {
    try {
      const response = await axios.get('/api/data');
      setLogs(response.data.logs);
      setCabeceras(response.data.cabeceras);
    } catch (error) {
      console.error("Error loading monitor data:", error);
    }
  };

  useEffect(() => {
    loadMonitorData();
    const interval = setInterval(loadMonitorData, 5000);
    return () => clearInterval(interval);
  }, []);

  const [payloadMode, setPayloadMode] = useState<'json' | 'xml'>('json');
  const [xmlPayload, setXmlPayload] = useState('');

  const sendSoapRequest = async () => {
    setLoading(true);
    setSoapResponse(null);
    
    let body = '';
    if (payloadMode === 'json') {
      body = `
        <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/">
          <soapenv:Header/>
          <soapenv:Body>
              <tem:TransferInfo>
                <tem:ReqTrxJMsg>${jsonPayload}</tem:ReqTrxJMsg>
                <tem:ReqToken>QK6AJI6S7ETR0A6C</tem:ReqToken>
              </tem:TransferInfo>
          </soapenv:Body>
        </soapenv:Envelope>
      `;
    } else {
      body = xmlPayload;
    }

    try {
      const response = await axios.post('/WCFSSIAC/req_integracion.asmx', body, {
        headers: { 'Content-Type': 'text/xml' }
      });
      setSoapResponse(response.data);
      loadMonitorData();
    } catch (error: any) {
      setSoapResponse(error.response?.data || "Error en la conexión con el WebService");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell relative min-h-screen overflow-hidden bg-[#05070a] text-zinc-300 font-sans selection:bg-emerald-500/30">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.16),_transparent_24%),radial-gradient(circle_at_bottom_right,_rgba(59,130,246,0.12),_transparent_28%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#0f172a] to-transparent" />

      <header className="app-header relative border-b border-zinc-800/50 bg-black/40 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-xl shadow-emerald-500/20">
              <Activity className="text-black w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">SSIAC .NET Integrator</h1>
              <p className="text-sm text-zinc-400">Interfaz de prueba SOAP + monitor de base de datos</p>
            </div>
          </div>
          <nav className="flex gap-2 bg-zinc-900/60 p-1.5 rounded-3xl border border-zinc-800 shadow-sm shadow-black/20">
            <button 
              onClick={() => setActiveTab('tester')}
              className={`px-5 py-2 rounded-2xl text-sm font-medium transition ${activeTab === 'tester' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-zinc-400 hover:text-white'}`}
            >
              SOAP Tester
            </button>
            <button 
              onClick={() => setActiveTab('monitor')}
              className={`px-5 py-2 rounded-2xl text-sm font-medium transition ${activeTab === 'monitor' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-zinc-400 hover:text-white'}`}
            >
              DB Monitor
            </button>
          </nav>
        </div>
      </header>

      <main className="app-main relative max-w-7xl mx-auto px-6 py-10">
        <div className="app-card mb-8 rounded-3xl border border-zinc-800/80 bg-zinc-950/70 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm">
          <h2 className="text-lg font-semibold text-white">Prueba tu WebService SOAP</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400 max-w-3xl">Usa esta interfaz para enviar el request SOAP a tu servicio y revisar la respuesta. Selecciona el modo JSON o XML y presiona el botón para invocar el endpoint.</p>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'tester' ? (
            <motion.div 
              key="tester"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              {/* Request Panel */}
              <div className="space-y-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-wrap gap-2">
                    <button 
                      onClick={() => setPayloadMode('json')}
                      className={`px-4 py-2 rounded-2xl text-sm font-medium transition ${payloadMode === 'json' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'}`}
                    >
                      JSON Mode
                    </button>
                    <button 
                      onClick={() => setPayloadMode('xml')}
                      className={`px-4 py-2 rounded-2xl text-sm font-medium transition ${payloadMode === 'xml' ? 'bg-sky-500 text-black shadow-lg shadow-sky-500/20' : 'bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'}`}
                    >
                      Raw XML Mode
                    </button>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500 bg-zinc-900/70 px-3 py-2 rounded-2xl border border-zinc-800">
                    POST /WCFSSIAC/req_integracion.asmx
                  </span>
                </div>
                <div className="relative group">
                  <textarea 
                    value={payloadMode === 'json' ? jsonPayload : xmlPayload}
                    onChange={(e) => payloadMode === 'json' ? setJsonPayload(e.target.value) : setXmlPayload(e.target.value)}
                    placeholder={payloadMode === 'json' ? "Pega tu JSON aquí..." : "Pega tu SOAP Envelope o SoapUI Project XML aquí..."}
                    className="w-full min-h-[480px] bg-zinc-900/70 border border-zinc-800 rounded-[2rem] p-6 font-mono text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all resize-none"
                    spellCheck={false}
                  />
                  <button 
                    onClick={sendSoapRequest}
                    disabled={loading}
                    className="absolute bottom-6 right-6 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold px-6 py-3 rounded-3xl flex items-center gap-2 shadow-2xl shadow-emerald-500/20 transition-all active:scale-[0.98]"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Invocar TransferInfo
                  </button>
                </div>
              </div>

              {/* Response Panel */}
              <div className="space-y-4">
                <h2 className="text-zinc-100 font-medium flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-blue-400" />
                  SOAP Response
                </h2>
                <div className="w-full h-[500px] bg-black border border-zinc-800 rounded-2xl p-6 font-mono text-sm overflow-auto relative">
                  {soapResponse ? (
                    <pre className="text-blue-300 whitespace-pre-wrap">{soapResponse}</pre>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-zinc-600">
                      <Terminal className="w-12 h-12 mb-4 opacity-20" />
                      <p>Waiting for request invocation...</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="monitor"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              {/* Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
                  <p className="text-zinc-500 text-xs uppercase tracking-wider mb-1">Total Comprobantes</p>
                  <p className="text-3xl font-light text-white">{cabeceras.length}</p>
                </div>
                <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
                  <p className="text-zinc-500 text-xs uppercase tracking-wider mb-1">Logs de Proceso</p>
                  <p className="text-3xl font-light text-white">{logs.length}</p>
                </div>
                <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
                  <p className="text-zinc-500 text-xs uppercase tracking-wider mb-1">Status del Servicio</p>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    <p className="text-emerald-500 font-medium">Online</p>
                  </div>
                </div>
              </div>

              {/* Data Table */}
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
                  <h3 className="text-white font-medium flex items-center gap-2">
                    <Database className="w-4 h-4 text-zinc-400" />
                    Tabla: reqws_comprobante_cab
                  </h3>
                  <button onClick={loadMonitorData} className="p-2 hover:bg-zinc-800 rounded-lg transition-colors">
                    <RefreshCw className="w-4 h-4 text-zinc-500" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="app-table w-full text-left text-sm">
                    <thead className="bg-black/30 text-zinc-500 uppercase text-[10px] tracking-widest">
                      <tr>
                        <th className="px-6 py-4 font-medium">ID</th>
                        <th className="px-6 py-4 font-medium">Fecha Comp.</th>
                        <th className="px-6 py-4 font-medium">Diario</th>
                        <th className="px-6 py-4 font-medium">Descripción</th>
                        <th className="px-6 py-4 font-medium">Registro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/50">
                      {cabeceras.map((cab) => (
                        <tr key={cab.id_cab} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-6 py-4 font-mono text-emerald-500">#{cab.id_cab}</td>
                          <td className="px-6 py-4 text-zinc-300">{cab.fecha_comprobante}</td>
                          <td className="px-6 py-4 text-zinc-300">{cab.codigo_diario}</td>
                          <td className="px-6 py-4 text-zinc-400 truncate max-w-xs">{cab.descripcion}</td>
                          <td className="px-6 py-4 text-zinc-500 text-xs">{new Date(cab.fecha_registro).toLocaleString()}</td>
                        </tr>
                      ))}
                      {cabeceras.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-zinc-600 italic">
                            No se han procesado comprobantes aún.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Info */}
      <footer className="app-footer fixed bottom-0 w-full border-t border-zinc-800/50 bg-black/50 backdrop-blur-md py-2 px-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center text-[10px] text-zinc-600 font-mono">
          <p>ENDPOINT: http://localhost:3000/WCFSSIAC/req_integracion.asmx</p>
          <p>DB: integracion.db (SQLite3)</p>
        </div>
      </footer>
    </div>
  );
}
