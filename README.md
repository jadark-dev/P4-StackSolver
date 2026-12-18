## Backend y datos (Mongoose)

Esta parte guarda los datos de StackSolver en MongoDB mediante Mongoose y expone
las operaciones de lectura y escritura a la API GraphQL. Las operaciones están
definidas en `CONTRATO.md`.

### Archivos

| Archivo | Para qué sirve |
|---|---|
| `backend/modelos/Usuario.js` | Usuarios: nombre, correo (único), contraseña cifrada y rol (`admin` o `usuario`) |
| `backend/modelos/Intercambio.js` | Ofertas y peticiones (`tipo`), con título, correo, fecha, descripción y autor |
| `backend/modelos/Seleccion.js` | Intercambios que guarda cada usuario |
| `backend/modelos/pluginErrores.js` | Plugin que traduce los errores de MongoDB a los códigos de la API |
| `backend/modelos/validaciones.js` | Validación del correo y de fechas reales (`AAAA-MM-DD`) |
| `backend/consultasAvanzadas.js` | `buscarIntercambios` y `resumenIntercambios`, con agregaciones |
| `backend/resolvers.js` / `schema.js` | Lógica y definición de cada operación GraphQL |
| `backend/errores.js` | `ErrorApi`: error con un código que el frontend puede leer |
| `backend/db.js` | Conexión con MongoDB, creación de índices y del administrador inicial |

### Qué hace Mongoose aquí

- **Validaciones:** correo con formato válido, fecha que exista de verdad,
  `tipo` y `rol` limitados a sus valores. También se validan las actualizaciones.
- **Índices:** `Intercambio` tiene tres compuestos (fecha, tipo+fecha, usuario+fecha),
  `Seleccion` tiene uno único (usuario+intercambio) para evitar repetidos, y el
  correo de `Usuario` es único. `db.js` espera a que existan antes de aceptar peticiones.
- **Hooks:** la contraseña se cifra con bcrypt antes de guardar; al borrar un
  usuario o un intercambio se borran en cascada sus selecciones (y los
  intercambios del usuario).
- **Plugin:** `pluginErrores` convierte los errores de duplicado o validación en
  `ErrorApi` (`DUPLICADO`, `DATOS_INVALIDOS`...).
- **Agregaciones:** `buscarIntercambios` combina `$match`, `$sort`, `$lookup`
  (autor y selecciones) y `$facet` (total y página a la vez);
  `resumenIntercambios` usa `$group` por tipo.
- **`lean()`:** las lecturas devuelven objetos planos.
- **Conexión:** pool de hasta 10 conexiones y error claro si la base de datos no responde.

### Variables de entorno

| Variable | Uso |
|---|---|
| `MONGODB_URI` | Dirección de MongoDB |
| `PORT` | Puerto de la API |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador que se crea si no existe ninguno |

La base de datos usada es `StackSolverP4`. Las pruebas usan otras dos
(`StackSolverP4_pruebas` y `StackSolverP4_pruebas_api`) que borran al terminar,
así que no tocan los datos reales. Aun así, conviene lanzarlas con un MongoDB
local en `MONGODB_URI` y no con el de producción.

### Pruebas

```
npm test
```
