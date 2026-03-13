# WebService SOAP req_integracion

Este proyecto implementa un WebService SOAP (.asmx) para integración con el sistema SSIAC, compatible con SOAP 1.1 y 1.2.

## Descripción

El WebService expone las siguientes operaciones:

- **ConfigWS**: Valida un token y devuelve configuración del ambiente.
- **TransferInfo**: Recibe un JSON con datos de comprobante contable, valida, procesa e inserta en base de datos.

Endpoint: `http://<server>/WCFSSIAC/req_integracion.asmx`

## Requisitos

- .NET Framework 4.7.2 o superior
- IIS (Internet Information Services)
- SQL Server (para base de datos)
- SoapUI (opcional, para pruebas)

## Instalación y Despliegue

1. **Clona o copia los archivos** a una carpeta en el servidor IIS.

2. **Configura IIS**:
   - Crea una nueva aplicación web apuntando a la carpeta `dotnet_source`.
   - Configura el pool de aplicaciones:
     - .NET CLR Version: v4.0.xxxx
     - Pipeline Mode: Integrated

3. **Configura la base de datos**:
   - Ejecuta el script `script_tablas.sql` en tu SQL Server para crear las tablas:
     - `reqws_comprobante_cab`
     - `reqws_comprobante_det`
     - `req_ws_procesamiento`
     - `req_log_errores`
   - Actualiza la connection string en `Web.config`:
     ```xml
     <add name="DB_INTEGRACION"
          connectionString="Data Source=TU_SERVIDOR;Initial Catalog=TU_BD;User ID=TU_USER;Password=TU_PASS"
          providerName="System.Data.SqlClient" />
     ```

4. **Permisos**:
   - Asegura que el usuario del pool IIS tenga permisos de lectura/escritura en la carpeta y acceso a la BD.

5. **Verifica el despliegue**:
   - Accede a `http://<tu_servidor>/WCFSSIAC/req_integracion.asmx` para ver la página de descripción del servicio.

## Uso

### Con SoapUI
- Importa el proyecto `req-integracion-soapui-project.xml` en SoapUI.
- Ejecuta los requests de prueba para `ConfigWS` y `TransferInfo`.

### Ejemplo de Consumo Programático
Usa el archivo `EjemploConsumo.cs` como referencia para consumir el servicio desde una aplicación .NET.

#### Request ConfigWS
```xml
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <ConfigWS xmlns="http://tempuri.org/WCFSSIAC/">
      <setConfigFile>QK6AJI6S7ETR0A6C</setConfigFile>
    </ConfigWS>
  </soap:Body>
</soap:Envelope>
```

#### Request TransferInfo
```xml
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <TransferInfo xmlns="http://tempuri.org/WCFSSIAC/">
      <ReqTrxJMsg>{"maestro":{"fecha":"22/05/2023","codigoDiario":"27","descripcion":"Texto","detalle":[...]}}</ReqTrxJMsg>
      <ReqToken>QK6AJI6S7ETR0A6C</ReqToken>
    </TransferInfo>
  </soap:Body>
</soap:Envelope>
```

#### Response Éxito
```json
{"codigo":0,"msgcode":"OK"}
```

#### Response Error
```json
{"codigo":1,"msgcode":"ERROR","detalle":"mensaje de error"}
```

## Estructura del Proyecto

```
dotnet_source/
├── req_integracion.asmx          # Archivo ASMX
├── req_integracion.asmx.cs       # Code-behind con lógica del servicio
├── Web.config                    # Configuración IIS y BD
├── script_tablas.sql             # Script para crear tablas en BD
├── EjemploConsumo.cs             # Ejemplo de cliente SOAP
└── req-integracion-soapui-project.xml  # Proyecto SoapUI para pruebas
```

## Validaciones y Procesamiento

- **Token**: Se valida contra un token hardcoded (QK6AJI6S7ETR0A6C).
- **JSON**: Se parsea y valida estructura (maestro y detalle requeridos).
- **BD**: Inserciones transaccionales; logs en tablas específicas.
- **Errores**: Se registran en BD y se devuelven en JSON.

## Notas

- El servicio usa `JavaScriptSerializer` para JSON (compatible con .NET Framework).
- Logging adicional via `System.Diagnostics.Trace`.
- Para producción, considera usar un token dinámico o configuración externa.

## Soporte

Si encuentras issues, revisa logs de IIS o Event Viewer.