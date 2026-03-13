using System;
using System.Collections.Generic;
using System.Web.Services;
using System.Web.Script.Serialization;
using System.Data.SqlClient;
using System.Configuration;
using System.Data;
using System.Diagnostics;

namespace WCFSSIAC
{
    [WebService(Namespace = "http://tempuri.org/WCFSSIAC/")]
    [WebServiceBinding(ConformsTo = WsiProfiles.BasicProfile1_1)]
    public class req_integracion : System.Web.Services.WebService
    {
        private readonly string _connString = ConfigurationManager.ConnectionStrings["DB_INTEGRACION"].ConnectionString;
        private const string VALID_TOKEN = "QK6AJI6S7ETR0A6C";

        [WebMethod]
        public string ConfigWS(string setConfigFile)
        {
            try
            {
                if (setConfigFile == VALID_TOKEN)
                {
                    Trace.WriteLine("ConfigWS: Token válido, devolviendo configuración.");
                    return "AMBIENTE: PRODUCCION; DB: SSIAC_PROD; STATUS: ACTIVE";
                }
                else
                {
                    Trace.WriteLine("ConfigWS: Token inválido.");
                    return "ERROR: TOKEN DE CONFIGURACION INVALIDO";
                }
            }
            catch (Exception ex)
            {
                Trace.WriteLine("ConfigWS: Error - " + ex.Message);
                return "ERROR: " + ex.Message;
            }
        }

        [WebMethod]
        public string TransferInfo(string ReqTrxJMsg, string ReqToken)
        {
            JavaScriptSerializer serializer = new JavaScriptSerializer();
            RespuestaWS respuesta = new RespuestaWS();

            try
            {
                Trace.WriteLine("TransferInfo: Iniciando procesamiento. Token: " + ReqToken);

                if (ReqToken != VALID_TOKEN)
                {
                    respuesta.codigo = 1;
                    respuesta.msgcode = "ERROR";
                    respuesta.detalle = "Token de seguridad inválido";
                    RegistrarErrorEnBD("Token inválido", ReqTrxJMsg, ReqToken);
                    return serializer.Serialize(respuesta);
                }

                ComprobanteRequest requestData = serializer.Deserialize<ComprobanteRequest>(ReqTrxJMsg);
                if (requestData == null || requestData.maestro == null)
                {
                    throw new Exception("Estructura JSON inválida: maestro no encontrado");
                }
                if (requestData.maestro.detalle == null || requestData.maestro.detalle.Count == 0)
                {
                    throw new Exception("Estructura JSON inválida: detalle vacío");
                }

                ProcesarEnSqlServer(requestData, ReqTrxJMsg, ReqToken);

                respuesta.codigo = 0;
                respuesta.msgcode = "OK";
                Trace.WriteLine("TransferInfo: Procesamiento exitoso.");
            }
            catch (Exception ex)
            {
                respuesta.codigo = 1;
                respuesta.msgcode = "ERROR";
                respuesta.detalle = ex.Message;
                RegistrarErrorEnBD(ex.Message, ReqTrxJMsg, ReqToken);
                Trace.WriteLine("TransferInfo: Error - " + ex.Message);
            }

            return serializer.Serialize(respuesta);
        }

        private void ProcesarEnSqlServer(ComprobanteRequest data, string rawJson, string token)
        {
            using (SqlConnection conn = new SqlConnection(_connString))
            {
                conn.Open();
                using (SqlTransaction trans = conn.BeginTransaction())
                {
                    try
                    {
                        SqlCommand cmdCab = new SqlCommand(@"INSERT INTO reqws_comprobante_cab (fecha_comprobante, codigo_diario, descripcion) 
                                                           VALUES (@fecha, @cod, @desc); SELECT SCOPE_IDENTITY();", conn, trans);
                        cmdCab.Parameters.AddWithValue("@fecha", data.maestro.fecha);
                        cmdCab.Parameters.AddWithValue("@cod", data.maestro.codigoDiario);
                        cmdCab.Parameters.AddWithValue("@desc", data.maestro.descripcion);
                        int idCab = Convert.ToInt32(cmdCab.ExecuteScalar());

                        foreach (var det in data.maestro.detalle)
                        {
                            SqlCommand cmdDet = new SqlCommand(@"INSERT INTO reqws_comprobante_det (id_cab, detalle, monto, tipo, codigo_cuenta, referencia, c_costos) 
                                                               VALUES (@idCab, @det, @monto, @tipo, @cta, @ref, @cc);", conn, trans);
                            cmdDet.Parameters.AddWithValue("@idCab", idCab);
                            cmdDet.Parameters.AddWithValue("@det", det.detalle);
                            cmdDet.Parameters.AddWithValue("@monto", decimal.Parse(det.monto));
                            cmdDet.Parameters.AddWithValue("@tipo", det.tipo);
                            cmdDet.Parameters.AddWithValue("@cta", det.codigoCuenta);
                            cmdDet.Parameters.AddWithValue("@ref", det.referencia);
                            cmdDet.Parameters.AddWithValue("@cc", det.cCostos);
                            cmdDet.ExecuteNonQuery();
                        }

                        SqlCommand cmdLog = new SqlCommand("INSERT INTO req_ws_procesamiento (token_utilizado, payload_recibido, resultado_json) VALUES (@tk, @p, 'OK')", conn, trans);
                        cmdLog.Parameters.AddWithValue("@tk", token);
                        cmdLog.Parameters.AddWithValue("@p", rawJson);
                        cmdLog.ExecuteNonQuery();

                        trans.Commit();
                    }
                    catch { trans.Rollback(); throw; }
                }
            }
        }

        private void RegistrarErrorEnBD(string errorMsg, string rawJson, string token)
        {
            try
            {
                using (SqlConnection conn = new SqlConnection(_connString))
                {
                    conn.Open();
                    SqlCommand cmd = new SqlCommand("INSERT INTO req_log_errores (fecha_error, mensaje_error, payload_recibido, token_utilizado) VALUES (GETDATE(), @msg, @p, @tk)", conn);
                    cmd.Parameters.AddWithValue("@msg", errorMsg);
                    cmd.Parameters.AddWithValue("@p", rawJson);
                    cmd.Parameters.AddWithValue("@tk", token);
                    cmd.ExecuteNonQuery();
                }
            }
            catch (Exception ex)
            {
                Trace.WriteLine("Error al registrar en BD: " + ex.Message);
            }
        }

        public class ComprobanteRequest { public Maestro maestro { get; set; } }
        public class Maestro { public string fecha { get; set; } public string codigoDiario { get; set; } public string descripcion { get; set; } public List<Detalle> detalle { get; set; } }
        public class Detalle { public string detalle { get; set; } public string monto { get; set; } public string tipo { get; set; } public string codigoCuenta { get; set; } public string referencia { get; set; } public string cCostos { get; set; } }
        public class RespuestaWS { public int codigo { get; set; } public string msgcode { get; set; } public string detalle { get; set; } }
    }
}
