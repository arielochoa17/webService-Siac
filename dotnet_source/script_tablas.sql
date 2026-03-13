USE [TU_BASE_DATOS];

CREATE TABLE reqws_comprobante_cab (
    id INT IDENTITY(1,1) PRIMARY KEY,
    fecha_comprobante NVARCHAR(10) NOT NULL,
    codigo_diario NVARCHAR(10) NOT NULL,
    descripcion NVARCHAR(500) NOT NULL,
    fecha_creacion DATETIME DEFAULT GETDATE()
);

CREATE TABLE reqws_comprobante_det (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_cab INT NOT NULL,
    detalle NVARCHAR(500) NOT NULL,
    monto DECIMAL(18,2) NOT NULL,
    tipo NVARCHAR(1) NOT NULL,
    codigo_cuenta NVARCHAR(20) NOT NULL,
    referencia NVARCHAR(50),
    c_costos NVARCHAR(50),
    FOREIGN KEY (id_cab) REFERENCES reqws_comprobante_cab(id)
);

CREATE TABLE req_ws_procesamiento (
    id INT IDENTITY(1,1) PRIMARY KEY,
    token_utilizado NVARCHAR(50) NOT NULL,
    payload_recibido NVARCHAR(MAX) NOT NULL,
    resultado_json NVARCHAR(50) NOT NULL,
    fecha_procesamiento DATETIME DEFAULT GETDATE()
);

CREATE TABLE req_log_errores (
    id INT IDENTITY(1,1) PRIMARY KEY,
    fecha_error DATETIME DEFAULT GETDATE(),
    mensaje_error NVARCHAR(500) NOT NULL,
    payload_recibido NVARCHAR(MAX),
    token_utilizado NVARCHAR(50)
);