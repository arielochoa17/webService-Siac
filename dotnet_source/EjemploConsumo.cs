using System;
using System.Net;
using System.IO;
using System.Xml;

class Program
{
    static void Main()
    {
        string endpoint = "http://localhost/WCFSSIAC/req_integracion.asmx";

        string configResponse = CallConfigWS(endpoint, "QK6AJI6S7ETR0A6C");
        Console.WriteLine("ConfigWS Response: " + configResponse);

        string jsonPayload = @"{
 ""maestro"": {
   ""fecha"": ""22/05/2023"",
   ""codigoDiario"": ""27"",
   ""descripcion"": ""Texto de la descripcion principal"",
   ""detalle"": [
     {
       ""detalle"": ""texto del detalle 1"",
       ""monto"": ""15000.25"",
       ""tipo"": ""H"",
       ""codigoCuenta"": ""4444555"",
       ""referencia"": ""1245"",
       ""cCostos"": ""codigoCosto1""
     },
     {
       ""detalle"": ""texto del detalle 2"",
       ""monto"": ""12500.85"",
       ""tipo"": ""D"",
       ""codigoCuenta"": ""777788"",
       ""referencia"": ""1245"",
       ""cCostos"": ""codigoCosto2""
     }
   ]
 }
}";
        string transferResponse = CallTransferInfo(endpoint, jsonPayload, "QK6AJI6S7ETR0A6C");
        Console.WriteLine("TransferInfo Response: " + transferResponse);
    }

    static string CallConfigWS(string endpoint, string token)
    {
        string soapEnvelope = $@"<?xml version=""1.0"" encoding=""utf-8""?>
<soap:Envelope xmlns:xsi=""http://www.w3.org/2001/XMLSchema-instance"" xmlns:xsd=""http://www.w3.org/2001/XMLSchema"" xmlns:soap=""http://schemas.xmlsoap.org/soap/envelope/"">
  <soap:Body>
    <ConfigWS xmlns=""http://tempuri.org/WCFSSIAC/"">
      <setConfigFile>{token}</setConfigFile>
    </ConfigWS>
  </soap:Body>
</soap:Envelope>";

        return SendSoapRequest(endpoint, soapEnvelope);
    }

    static string CallTransferInfo(string endpoint, string jsonMsg, string token)
    {
        string soapEnvelope = $@"<?xml version=""1.0"" encoding=""utf-8""?>
<soap:Envelope xmlns:xsi=""http://www.w3.org/2001/XMLSchema-instance"" xmlns:xsd=""http://www.w3.org/2001/XMLSchema"" xmlns:soap=""http://schemas.xmlsoap.org/soap/envelope/"">
  <soap:Body>
    <TransferInfo xmlns=""http://tempuri.org/WCFSSIAC/"">
      <ReqTrxJMsg>{jsonMsg}</ReqTrxJMsg>
      <ReqToken>{token}</ReqToken>
    </TransferInfo>
  </soap:Body>
</soap:Envelope>";

        return SendSoapRequest(endpoint, soapEnvelope);
    }

    static string SendSoapRequest(string endpoint, string soapEnvelope)
    {
        HttpWebRequest request = (HttpWebRequest)WebRequest.Create(endpoint);
        request.Headers.Add("SOAPAction", "\"http://tempuri.org/WCFSSIAC/ConfigWS\"");
        request.ContentType = "text/xml;charset=\"utf-8\"";
        request.Accept = "text/xml";
        request.Method = "POST";

        using (Stream stream = request.GetRequestStream())
        {
            byte[] data = System.Text.Encoding.UTF8.GetBytes(soapEnvelope);
            stream.Write(data, 0, data.Length);
        }

        using (WebResponse response = request.GetResponse())
        using (StreamReader reader = new StreamReader(response.GetResponseStream()))
        {
            string result = reader.ReadToEnd();
            XmlDocument doc = new XmlDocument();
            doc.LoadXml(result);
            XmlNode node = doc.SelectSingleNode("//ConfigWSResult") ?? doc.SelectSingleNode("//TransferInfoResult");
            return node?.InnerText ?? result;
        }
    }
}