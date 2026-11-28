CREATE DATABASE IF NOT EXISTS silpancheria_el_valle;

USE silpancheria_el_valle;

CREATE TABLE usuarios (
    usuario_id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL ,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('ADMIN', 'CAJERO', 'COCINA', 'BARRA','PROVEEDOR') ,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE proveedores (
    proveedor_id VARCHAR(20) PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    telefono VARCHAR(30),
    activo BOOLEAN NOT NULL DEFAULT TRUE
) ;


CREATE TABLE Insumo (
    Insumo_Id VARCHAR(20) PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    unidad_medicion ENUM('G', 'ML', 'UNID') NOT NULL,
    costo_inicial_unitario DECIMAL(10,4) NOT NULL,
    stock_inicial DECIMAL(10,2) NOT NULL,
    stock_minimo DECIMAL(10,2) NOT NULL,
    proveedor_id VARCHAR(20) NOT NULL,
    CONSTRAINT fk_insumo_proveedor
        FOREIGN KEY (proveedor_id) REFERENCES proveedores(proveedor_id)
        ON UPDATE CASCADE ON DELETE cascade
) ;

CREATE TABLE precios_historicos (
    registro_id VARCHAR(20) PRIMARY KEY,
    fecha DATE NOT NULL,
    precio_unitario DECIMAL(10,4) NOT NULL,
    observacion VARCHAR(255),
    insumo_id VARCHAR(20) NOT NULL,
    CONSTRAINT fk_precios_historicos_insumo
        FOREIGN KEY (insumo_id) REFERENCES Insumo(Insumo_Id)
        ON UPDATE CASCADE ON DELETE cascade
) ;


CREATE TABLE productos (
    producto_id VARCHAR(20) PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    categoria ENUM('PLATOS', 'BEBIDAS') NOT NULL,
    area ENUM('COCINA', 'BARRA') NOT NULL,
    precio_venta DECIMAL(10,2) NOT NULL,
    costo_base DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    margen_bruto DECIMAL(6,2) NOT NULL DEFAULT 0.00
);


CREATE TABLE recetas (
    producto_id VARCHAR(20) NOT NULL,
    insumo_id VARCHAR(20) NOT NULL,
    cantidad DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (producto_id, insumo_id),
    CONSTRAINT fk_recetas_producto
        FOREIGN KEY (producto_id) REFERENCES productos(producto_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_recetas_insumo
        FOREIGN KEY (insumo_id) REFERENCES Insumo(Insumo_Id)
        ON UPDATE CASCADE ON DELETE Cascade
);


CREATE TABLE pedidos (
    pedido_id VARCHAR(20) PRIMARY KEY,
    fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modalidad ENUM('MESA', 'PARA_LLEVAR'),
    estado ENUM('PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO') NOT NULL DEFAULT 'PENDIENTE',
    total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    nombre_cliente VARCHAR(20) NOT NULL,
    NIT_cliente INT NOT NULL
) ;

CREATE TABLE detalle_pedido (
    detalle_id INT AUTO_INCREMENT PRIMARY KEY,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    pedido_id VARCHAR(20) NOT NULL,
    producto_id VARCHAR(20) NOT NULL,
    CONSTRAINT fk_detalle_pedido_pedido
        FOREIGN KEY (pedido_id) REFERENCES pedidos(pedido_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_detalle_pedido_producto
        FOREIGN KEY (producto_id) REFERENCES productos(producto_id)
        ON UPDATE CASCADE ON DELETE cascade
) ;


CREATE TABLE Mermas (
    Merma_Id VARCHAR(20) PRIMARY KEY,
    fecha DATE NOT NULL,
    cantidad_perdida DECIMAL(10,2) NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    insumo_id VARCHAR(20) NOT NULL,
    CONSTRAINT fk_mermas_insumo
        FOREIGN KEY (insumo_id) REFERENCES Insumo(Insumo_Id)
        ON UPDATE CASCADE ON DELETE cascade
);


CREATE TABLE alertas_stock (
    alerta_Id INT AUTO_INCREMENT PRIMARY KEY,
    fecha_alerta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    stock_registrado DECIMAL(10,2) NOT NULL,
    estado ENUM('ACTIVA', 'RESUELTA') NOT NULL DEFAULT 'ACTIVA',
    insumo_id VARCHAR(20) NOT NULL,
    CONSTRAINT fk_alertas_stock_insumo
        FOREIGN KEY (insumo_id) REFERENCES Insumo(Insumo_Id)
        ON UPDATE CASCADE ON DELETE cascade
);