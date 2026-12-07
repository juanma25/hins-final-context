# Feature Specification: Edición de datos del parque y de ROI

**Feature Branch**: `016-editar-parque-roi`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "En el parque necesitamos manejar la edición de los campos de un parque. Se accede desde un botón de 3 puntos (junto a los tabs Performance / Retorno de Inversión) que muestra un menú con las opciones 'Editar Parque' y 'Editar ROI' (NO incluir 'Descargar reportes'). Editar Parque abre un panel lateral 'Editar datos del parque' (foto, nombre, inicio de operaciones, capacidad instalada, potencia de acople, equipamiento, N° de medidor). Editar ROI abre un panel 'Editar datos de ROI' (monto invertido, plazo, costos O&M, generación estimada año 1 por mes, degradación anual, escenarios de proyección). Todos los campos están en el modelo parque del backend."

## Contexto

Hoy los datos descriptivos del parque (nombre, foto, inicio de operaciones, potencias, equipamiento) y los supuestos financieros que alimentan el Retorno de Inversión (monto invertido, plazo, costos operativos, generación estimada, degradación y escenarios) solo pueden cargarse al crear el parque o directamente en el backend. No existe forma de corregirlos desde la interfaz.

Esta feature agrega un menú de acciones (botón "⋯") en el encabezado del detalle del parque, a la derecha del selector *Performance / Retorno de Inversión*, con dos opciones:

- **Editar Parque** → panel lateral "Editar datos del parque".
- **Editar ROI** → panel lateral "Editar datos de ROI".

La opción "Descargar reportes" que aparece en el diseño **queda fuera de alcance** y no se muestra.

El backend ya guarda todos estos datos: los campos del parque y los supuestos financieros en el propio parque; la generación estimada como valores mensuales (año, mes, kWh); y los escenarios de proyección como registros con nombre, variación de tarifa (%) y porcentaje PVsyst.

## Clarifications

### Session 2026-12-07

- Q: ¿Cómo se carga la foto nueva del parque, si el parque guarda una URL? → A: El backend fue ajustado y acepta directamente un archivo de imagen; el frontend igualmente valida tipo y tamaño antes de enviarlo.
- Q: ¿Qué roles pueden editar el parque y el ROI? → A: HINS Admin y AGC (administrador comunitario). El dueño GDD y el socio no ven el menú de edición.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Editar los datos generales del parque (Priority: P1)

Un usuario con permiso abre el detalle de un parque, pulsa el botón "⋯", elige **Editar Parque** y ve un panel lateral con los valores actuales: foto (con nombre del parque, badge de tipo GDD/GDCV y botón "Cambiar"), nombre, inicio de operaciones (mes y año en dos selectores), capacidad instalada (kWp), potencia de acople (kWp), equipamiento y N° de medidor. Modifica lo que necesita y pulsa **Guardar cambios**; el panel se cierra y el detalle del parque muestra los nuevos valores.

**Why this priority**: Es la corrección más frecuente (nombres, potencias, fecha de inicio mal cargados) y afecta todas las pantallas del parque, incluyendo cálculos que dependen del inicio de operaciones y la capacidad.

**Independent Test**: Abrir un parque, cambiar nombre, inicio de operaciones y capacidad instalada, guardar y verificar que el encabezado y los indicadores muestran los nuevos valores tras recargar.

**Acceptance Scenarios**:

1. **Given** el detalle de un parque, **When** el usuario pulsa "⋯", **Then** ve un menú con exactamente "Editar Parque" y "Editar ROI" (sin "Descargar reportes").
2. **Given** el menú abierto, **When** elige "Editar Parque", **Then** se abre un panel lateral desde la derecha, con el fondo atenuado, titulado "Editar datos del parque" y con todos los campos precargados con los valores actuales del parque.
3. **Given** el panel abierto sin cambios, **When** el usuario lo observa, **Then** el botón "Guardar cambios" está deshabilitado; se habilita en cuanto algún campo difiere del valor original y todos los campos son válidos.
4. **Given** el usuario modificó campos válidos, **When** pulsa "Guardar cambios", **Then** se guardan solo los campos modificados, el panel se cierra, se muestra una confirmación y el detalle del parque refleja los nuevos datos sin recargar manualmente la página.
5. **Given** el usuario vació un campo opcional (potencia de acople o equipamiento), **When** guarda, **Then** ese dato queda borrado en el parque.
6. **Given** el usuario dejó vacío el nombre o la capacidad instalada, o ingresó un valor fuera de rango, **When** intenta guardar, **Then** ve un mensaje junto al campo y no se envía nada.
7. **Given** el panel con cambios sin guardar, **When** el usuario pulsa "Cancelar", la "×" o fuera del panel, **Then** el panel se cierra y el parque no cambia.
8. **Given** el guardado falla, **When** el sistema responde con error, **Then** el panel permanece abierto con los valores ingresados y muestra un mensaje de error comprensible.

---

### User Story 2 - Editar los supuestos financieros del ROI (Priority: P1)

Un usuario con permiso elige **Editar ROI** en el menú "⋯" y ve un panel lateral "Editar datos de ROI" con: tarjeta resumen del parque (nombre, badge de tipo, "Inicio: Mes Año · Potencia instalada: N kWp"), el aviso de parque en operación cuando corresponda, y los campos Monto Total Invertido (u$s), Plazo del proyecto (años), Costos operativos O&M (costo anual u$s/kWp e incremento anual %) y Degradación anual (%). Edita los valores y guarda; la vista de Retorno de Inversión se recalcula con los nuevos datos.

**Why this priority**: Sin estos valores la pestaña Retorno de Inversión no puede calcular recuperación, payback ni proyecciones; hoy no hay forma de cargarlos o corregirlos desde la interfaz.

**Independent Test**: Abrir Editar ROI en un parque sin monto invertido, cargar monto, plazo, O&M y degradación, guardar y verificar que la pestaña Retorno de Inversión deja de indicar "sin inversión" y muestra los indicadores calculados con esos valores.

**Acceptance Scenarios**:

1. **Given** el menú "⋯", **When** el usuario elige "Editar ROI", **Then** se abre el panel "Editar datos de ROI" con la tarjeta resumen del parque y los campos precargados con los valores actuales (vacíos si no existen).
2. **Given** un parque cuyo inicio de operaciones es igual o anterior al mes actual, **When** se abre el panel, **Then** se muestra el aviso "Parque en operación — Modificar estos valores recalculará los datos financieros del parque."; si el inicio es futuro, el aviso no aparece.
3. **Given** el usuario ingresa costo O&M en u$s/kWp, **When** guarda, **Then** el sistema almacena el costo anual total equivalente (u$s/kWp × capacidad instalada) y, al reabrir, lo muestra nuevamente expresado en u$s/kWp.
4. **Given** los campos opcionales (O&M, degradación) vacíos, **When** guarda, **Then** el guardado se acepta y esos datos quedan sin valor.
5. **Given** valores inválidos (monto negativo, plazo no entero o fuera de 1–100, incremento fuera de −100 a 1000 %, degradación fuera de 0–100 %), **When** intenta guardar, **Then** ve el error junto al campo y no se envía nada.
6. **Given** un guardado exitoso, **When** se cierra el panel, **Then** la pestaña Retorno de Inversión y la tarjeta resumen muestran datos recalculados sin recarga manual.

---

### User Story 3 - Cargar la generación estimada del Año 1 (Priority: P2)

Dentro de "Editar datos de ROI", la sección opcional **Generación estimada Año 1 (kWh)** muestra una grilla de 12 campos (Ene a Dic) con el total anual calculado en vivo junto al título (ej. "2.150.000 kWh/año"). El usuario carga o corrige los valores mensuales y los guarda junto con el resto del ROI.

**Why this priority**: Es la base de las proyecciones y escenarios, pero el ROI realizado funciona sin ella, por eso va después de los supuestos principales.

**Independent Test**: Cargar 12 valores mensuales, verificar que el total anual se actualiza al escribir, guardar, reabrir el panel y comprobar que los 12 valores persisten.

**Acceptance Scenarios**:

1. **Given** el parque ya tiene generación estimada para su primer año de operación, **When** se abre el panel, **Then** cada mes muestra su valor en formato de miles con punto (ej. 207.833).
2. **Given** el usuario edita un mes, **When** cambia el valor, **Then** el total anual junto al título se actualiza inmediatamente.
3. **Given** el usuario carga valores y guarda, **Then** cada mes del Año 1 se guarda en el período (año, mes) correspondiente a los 12 meses que empiezan en el inicio de operaciones del parque; los meses no modificados no se alteran.
4. **Given** un valor negativo o no numérico, **When** intenta guardar, **Then** ve el error en ese mes y no se guarda nada de la generación.
5. **Given** el usuario vacía un mes que tenía valor, **When** guarda, **Then** ese mes queda sin generación estimada.

---

### User Story 4 - Ajustar los escenarios de proyección (Priority: P3)

La sección colapsable **Escenarios de proyección (Opcional)** muestra cerrada un resumen ("Opt 2% / 100% · Base 0% / 90% · Cons −2% / 80%"). Al expandirla, una tabla con tres filas (Optimista, Base, Conservador) permite editar la variación anual de tarifa USD (%) y el porcentaje de producción PVsyst (%).

**Why this priority**: Los escenarios refinan las proyecciones; los valores por defecto son razonables para la mayoría de los parques.

**Independent Test**: Expandir la sección, cambiar el escenario Conservador a −3 % / 75 %, guardar, reabrir y verificar que el resumen colapsado refleja el cambio.

**Acceptance Scenarios**:

1. **Given** un parque sin escenarios, **When** se abre el panel, **Then** la sección muestra los valores por defecto: Optimista 2 % / 100 %, Base 0 % / 90 %, Conservador −2 % / 80 %.
2. **Given** un parque con escenarios guardados con esos nombres, **When** se abre el panel, **Then** se muestran sus valores actuales.
3. **Given** el usuario modifica un escenario y guarda, **Then** el escenario existente se actualiza, o se crea si no existía; los escenarios no modificados no se tocan.
4. **Given** variación de tarifa fuera de −100 a 1000 % o PVsyst fuera de 0 a 200 %, **When** intenta guardar, **Then** ve el error en la celda y no se guarda.
5. **Given** la sección colapsada, **When** el usuario edita valores y la cierra, **Then** el resumen refleja los valores editados.

---

### User Story 5 - Cambiar la foto del parque (Priority: P3)

En el panel "Editar datos del parque", la tarjeta superior muestra la miniatura de la foto actual (o un marcador si no hay), el nombre del parque, el badge de tipo y el texto "Foto cargada"/"Sin foto". El botón **Cambiar** permite elegir una nueva imagen, que se previsualiza en la miniatura antes de guardar.

**Why this priority**: Mejora la identificación visual del parque pero no afecta datos ni cálculos.

**Independent Test**: Cambiar la foto de un parque, guardar, y verificar que la nueva imagen aparece en la tarjeta del panel y donde el producto muestra la foto del parque.

**Acceptance Scenarios**:

1. **Given** el panel abierto, **When** el usuario pulsa "Cambiar" y selecciona una imagen válida, **Then** la miniatura muestra la nueva imagen y "Guardar cambios" se habilita.
2. **Given** un archivo que no es JPG, PNG o WebP, o que supera 5 MB, **When** lo selecciona, **Then** ve un mensaje de error que indica el motivo, la foto no cambia y no se envía nada al servidor.
3. **Given** una nueva foto seleccionada, **When** guarda, **Then** el archivo de imagen se envía al sistema, el parque queda con la nueva foto y la miniatura muestra la imagen guardada.
4. **Given** el servidor rechaza la imagen, **When** guarda, **Then** el panel permanece abierto, muestra el motivo y conserva el resto de los cambios ingresados.

---

### Edge Cases

- El usuario abre "Editar Parque" y luego "Editar ROI": solo un panel puede estar abierto a la vez.
- El parque cambia su capacidad instalada en "Editar Parque": la próxima apertura de "Editar ROI" convierte el costo O&M a u$s/kWp con la nueva capacidad (el costo anual total almacenado no se reescala automáticamente).
- Se cambia el inicio de operaciones a una fecha posterior a meses que ya tienen generación estimada: esos meses quedan marcados por el sistema como anteriores al inicio; el panel de ROI muestra el Año 1 según el nuevo inicio.
- Capacidad instalada igual a 0 o ausente: no se puede convertir u$s/kWp; el campo O&M se deshabilita con una indicación de cargar la capacidad primero.
- Números con formato local: los campos aceptan coma decimal (0,4) y punto como separador de miles (21.000.000).
- El N° de medidor proviene del medidor principal configurado del parque: se muestra como dato de solo lectura (con el placeholder "Ej: MED-004812" si no hay medidor) y no se edita desde este panel.
- Guardado parcial en ROI (p. ej. los datos del parque se guardan pero falla la generación estimada): el panel permanece abierto, indica qué sección falló y permite reintentar sin perder lo ingresado.
- Dos usuarios editan el mismo parque: prevalece el último guardado (sin control de concurrencia).
- Panel en pantallas bajas: el contenido es desplazable y los botones Cancelar / Guardar cambios quedan fijos al pie.

## Requirements *(mandatory)*

### Functional Requirements

**Menú de acciones**

- **FR-001**: El encabezado del detalle del parque MUST mostrar un botón "⋯" a la derecha del selector Performance / Retorno de Inversión, visible en ambas pestañas, para los usuarios con permiso de edición.
- **FR-002**: El menú MUST ofrecer exactamente dos opciones con ícono de lápiz: "Editar Parque" y "Editar ROI". "Descargar reportes" MUST NOT mostrarse.
- **FR-003**: Solo los usuarios con rol HINS Admin o AGC MUST ver el botón "⋯"; el dueño GDD y el socio MUST NOT verlo.

**Panel "Editar datos del parque"**

- **FR-004**: El panel MUST abrirse como lateral derecho sobre el contenido atenuado, con título, botón de cierre "×", contenido desplazable y pie fijo con "Cancelar" y "Guardar cambios".
- **FR-005**: El panel MUST mostrar y permitir editar: nombre (obligatorio, 1–200 caracteres), inicio de operaciones (mes y año, obligatorio), capacidad instalada en kWp (obligatoria, > 0), potencia de acople en kWp (opcional, ≥ 0), equipamiento (opcional, hasta 2000 caracteres).
- **FR-006**: El panel MUST mostrar el N° de medidor del medidor principal como dato de solo lectura.
- **FR-007**: El selector de año de inicio MUST ofrecer un rango razonable (desde 2000 hasta el año actual + 5).
- **FR-008a**: La foto MUST cargarse eligiendo un archivo de imagen desde el dispositivo. Antes de enviarlo, el sistema MUST validar en el cliente que sea JPG, PNG o WebP y no supere 5 MB, y MUST mostrar una vista previa en la miniatura.
- **FR-008**: Al guardar, el sistema MUST enviar solo los campos modificados; vaciar un campo opcional MUST borrar su valor.

**Panel "Editar datos de ROI"**

- **FR-009**: El panel MUST mostrar una tarjeta resumen no editable con nombre del parque, badge de tipo (GDD/GDCV), mes y año de inicio y potencia instalada en kWp.
- **FR-010**: El panel MUST mostrar el aviso "Parque en operación" cuando el inicio de operaciones es igual o anterior al mes actual.
- **FR-011**: El panel MUST permitir editar: Monto Total Invertido en u$s (≥ 0), Plazo del proyecto en años enteros (1–100), Costo O&M anual en u$s/kWp (≥ 0, opcional), Incremento anual de O&M en % (−100 a 1000, opcional) y Degradación anual en % (0–100, opcional).
- **FR-012**: El costo O&M MUST ingresarse y mostrarse en u$s/kWp y almacenarse como costo anual total en u$s (valor × capacidad instalada vigente). Bajo el campo, el panel MUST mostrar el equivalente anual ("Equivale a u$s X/año con la capacidad actual") para que sea visible el efecto de cambiar la capacidad.
- **FR-013**: Los campos "Plazo del proyecto", "Costos operativos (O&M)", "Generación estimada" y "Escenarios de proyección" MUST mostrar un ícono de información con una breve explicación al pasar el cursor o tocarlo.
- **FR-014**: La sección Generación estimada Año 1 MUST mostrar 12 campos (Ene–Dic) en kWh, con el total anual calculado en vivo, y guardar cada mes en el período correspondiente a los primeros 12 meses desde el inicio de operaciones.
- **FR-015**: La sección Escenarios de proyección MUST ser colapsable, mostrar un resumen de una línea al estar cerrada y, al abrirse, una tabla con Optimista, Base y Conservador editables (Tarifa USD/año % en −100 a 1000; Prod. PVsyst % en 0 a 200).
- **FR-016**: Si un escenario no existe, el panel MUST mostrar los valores por defecto (Opt 2 %/100 %, Base 0 %/90 %, Cons −2 %/80 %) y crearlo al guardar; si existe, MUST actualizarlo solo si cambió.
- **FR-017**: Tras guardar con éxito, la vista Retorno de Inversión y los datos del parque MUST refrescarse automáticamente.

**Comportamiento común**

- **FR-018**: "Guardar cambios" MUST estar deshabilitado mientras no haya cambios o haya errores de validación, y mostrar estado de carga mientras se guarda (evitando doble envío).
- **FR-019**: Los campos numéricos MUST aceptar y mostrar formato es-AR (punto de miles, coma decimal) y unidades al costado (kWp, u$s, años, u$s/kWp, %).
- **FR-020**: Cancelar, "×", Escape o clic fuera MUST cerrar el panel descartando los cambios sin guardar.
- **FR-021**: Ante error de guardado, el panel MUST permanecer abierto con los valores ingresados y mostrar un mensaje; en ROI MUST indicar qué sección falló.
- **FR-022**: Tras guardar con éxito, el sistema MUST mostrar una confirmación breve y no bloqueante (mensaje de estado en pantalla que desaparece solo a los pocos segundos y es anunciado por lectores de pantalla).

### Key Entities

- **Parque**: nombre, tipo (GDD/GDCV), foto (URL), inicio de operaciones (mes/año), capacidad instalada (kWp), potencia de acople, equipamiento, N° de medidor principal (derivado, solo lectura), monto invertido (USD), plazo del proyecto (años), costos operativos anuales (USD totales), incremento anual de costos (%), degradación anual (%).
- **Generación estimada mensual**: parque, año, mes, energía estimada (kWh). Un valor por período.
- **Escenario de proyección**: parque, nombre (único por parque: Optimista, Base, Conservador), variación anual de tarifa (%), porcentaje PVsyst (%).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un usuario con permiso corrige un dato del parque (abrir menú → editar → guardar) en menos de 30 segundos.
- **SC-002**: Un usuario carga los supuestos completos de ROI (monto, plazo, O&M, 12 meses de generación, degradación) en menos de 3 minutos.
- **SC-003**: El 100 % de los cambios guardados se reflejan en el detalle del parque y en Retorno de Inversión sin que el usuario recargue la página.
- **SC-004**: El 100 % de los valores fuera de rango se detectan antes de enviar, con un mensaje junto al campo.
- **SC-007**: Abrir el panel "Editar datos de ROI" muestra los valores actuales en menos de 1 segundo con el backend local, y guardar completa en menos de 2 segundos.
- **SC-005**: Cero cambios persistidos al cancelar o cerrar el panel.
- **SC-006**: Los valores reabiertos coinciden exactamente con los guardados (incluido O&M en u$s/kWp, con tolerancia de redondeo de 2 decimales).

## Assumptions

- Los campos del parque y los supuestos financieros se actualizan sobre el parque existente; la generación estimada y los escenarios se guardan en sus propios registros del parque. Un solo "Guardar cambios" persiste las tres partes.
- "Año 1" corresponde a los 12 meses que comienzan en el mes de inicio de operaciones; la grilla se rotula por mes calendario (Ene–Dic) y cada mes se asigna al año que le corresponde dentro de ese período.
- El costo O&M se muestra en u$s/kWp porque así lo expresa el negocio; el dato almacenado es el total anual en USD.
- La potencia de acople se muestra con la unidad "kWp" siguiendo el diseño aprobado; el valor numérico se guarda tal cual en el campo de acople del backend (que lo declara en kW) y NO se convierte. Pendiente de confirmar con negocio si la etiqueta correcta es kW; cambiarla es un ajuste de texto en un solo lugar.
- El cierre del panel (Cancelar, "×", Escape, clic fuera) descarta los cambios sin pedir confirmación, tal como define FR-020.
- El N° de medidor se gestiona en la configuración de medidores y aquí es solo lectura.
- Los escenarios se identifican por su nombre (Optimista, Base, Conservador); otros escenarios que el parque pudiera tener no se muestran ni se modifican.
- Campos del modelo no presentes en el diseño (dirección, coordenadas, contacto) quedan fuera de alcance.
- "Descargar reportes" queda fuera de alcance.
- Límites de foto (JPG/PNG/WebP, máx. 5 MB) son el valor por defecto del cliente; si el backend define otros límites, el cliente se alinea a ellos.

## Dependencies

- **Subida de foto**: el backend acepta un archivo de imagen para la foto del parque. Al 2026-12-07 la documentación del backend en ejecución local aún describe solo `fotoUrl` como URL; confirmar la forma exacta del envío en `/speckit-plan`.
- **Permisos de AGC**: la documentación del backend indica que la actualización del parque requiere HINS Admin. Para cumplir FR-003, el backend debe permitir también a AGC actualizar el parque, la generación estimada y los escenarios; confirmar en `/speckit-plan`.
- El panel sigue el sistema visual existente del producto (tipografía, bordes, badge de tipo, botón primario).
