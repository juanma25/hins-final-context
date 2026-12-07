# Feature Specification: Energía nominal por período y barras diarias en 1M

**Feature Branch**: `017-energia-nominal-barras-mes`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "En el gráfico 'Energía Generada del Parque' de la vista de detalle del parque, el modo DIA hoy muestra la energía acumulada a lo largo del día (curva creciente). El cliente no desea acumulado sino valores nominales (no acumulados) de cada período, para que el comportamiento se vea como una campana / curva de Gauss (generación por intervalo horario). Actualizar la construcción del gráfico en consecuencia. Para el caso del mes (1M), se quiere tener barras por día, no una única barra por mes. Mantener selector de rangos DIA, 1M, 6M, 1A, TODO, navegación por fecha, y series (Medidor principal, FusionSolar)."

## Clarifications

### Session 2026-12-07

- Q: ¿1M debe permitir elegir el mes? → A: Sí. Selector de mes con el mismo patrón que DIA (selector desplegable + flechas anterior/siguiente); abre en el mes en curso y no permite meses futuros.
- Q: ¿Cómo se muestran las series en las barras de 1M? → A: Dos barras por día agrupadas lado a lado (Medidor principal y FusionSolar); si un día falta una serie, queda solo la otra.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver la generación del día por hora (campana) (Priority: P1)

Como usuario que consulta el detalle de un parque, al elegir la pestaña DIA quiero ver cuánta energía se generó en cada intervalo horario (valor nominal, no acumulado), de modo que la curva suba al amanecer, alcance un máximo al mediodía y baje al atardecer, con forma de campana.

**Why this priority**: Es el pedido central del cliente; la curva acumulada actual no muestra el comportamiento real de la generación solar.

**Independent Test**: Abrir un parque con datos horarios para un día soleado y verificar que la curva tiene forma de campana, con ceros (o valores mínimos) de noche y pico al mediodía, y que cada punto coincide con la energía generada en esa hora.

**Acceptance Scenarios**:

1. **Given** un día con datos horarios acumulados para el medidor principal, **When** el usuario abre la pestaña DIA, **Then** cada punto muestra la energía generada en esa hora (diferencia respecto a la hora anterior), no el acumulado del día.
2. **Given** el mismo día, **When** el usuario pasa el cursor sobre un punto, **Then** el detalle indica la hora y la energía generada en ese intervalo en kWh.
3. **Given** un día con datos de ambos medidores (principal y FusionSolar), **When** se muestra el gráfico, **Then** ambas series se presentan con valores nominales por hora y mantienen su leyenda.
4. **Given** un día completo, **When** se suman los valores horarios mostrados, **Then** el total coincide con la energía generada del día informada en el resumen del gráfico.

---

### User Story 2 - Ver el mes con una barra por día (Priority: P1)

Como usuario, al elegir 1M quiero ver una barra por cada día del mes con la energía generada ese día, en lugar de una única barra con el total del mes, para identificar días de mayor y menor generación.

**Why this priority**: Segundo pedido explícito del cliente; hoy 1M no permite ver el comportamiento diario.

**Independent Test**: Seleccionar 1M en un parque con datos diarios del mes y verificar que aparecen tantas barras como días con datos, cada una con su valor diario.

**Acceptance Scenarios**:

1. **Given** un mes con datos diarios, **When** el usuario selecciona 1M, **Then** se muestran barras diarias (una por día del mes) con la energía generada ese día, con dos barras agrupadas por día: Medidor principal y FusionSolar.
   - Si un día solo tiene una serie, se muestra solo esa barra.
5. **Given** la pestaña 1M, **When** el usuario elige otro mes con el selector o con las flechas anterior/siguiente, **Then** el gráfico muestra las barras diarias de ese mes y el resumen muestra el total de cada serie.
6. **Given** el mes en curso, **When** se muestra 1M, **Then** la flecha "siguiente" está deshabilitada y el selector no permite meses futuros.
2. **Given** días del mes sin dato (futuros o faltantes), **When** se muestra 1M, **Then** esos días aparecen sin barra y se distinguen de un día con generación cero real.
3. **Given** el usuario pasa el cursor sobre una barra, **When** se muestra el detalle, **Then** indica el día y la energía en kWh.
4. **Given** el mes seleccionado, **When** se suman las barras diarias, **Then** el total coincide con el total mensual informado.

---

### User Story 3 - Conservar el resto de la experiencia del gráfico (Priority: P2)

Como usuario quiero que el selector de rangos (DIA, 1M, 6M, 1A, TODO), la navegación por fecha, el resumen (ingreso y acumulado histórico) y las series sigan funcionando igual que hoy.

**Why this priority**: Evita regresiones en lo que el cliente no pidió cambiar.

**Independent Test**: Recorrer todas las pestañas y la navegación anterior/siguiente y comprobar que se comportan como antes, salvo DIA y 1M.

**Acceptance Scenarios**:

1. **Given** cualquier pestaña, **When** el usuario cambia de rango o navega con las flechas o el selector de fecha, **Then** el gráfico se actualiza sin errores.
2. **Given** las pestañas 6M, 1A y TODO, **When** se muestran, **Then** su presentación no cambia respecto de la versión actual.
3. **Given** que el resumen muestra "Acumulado histórico", **When** se cambia el gráfico del día a valores nominales, **Then** ese indicador sigue mostrando el acumulado histórico del parque (es un dato de resumen, no la curva).

---

### Edge Cases

- Día sin datos horarios: se muestra estado vacío claro, sin curva en cero engañosa.
- Hora con dato faltante entre dos horas con dato: no se inventa valor; el punto queda sin dato y no distorsiona el intervalo siguiente.
- Acumulado que disminuye entre horas consecutivas (reinicio del contador o corrección del medidor): el intervalo no debe mostrar valores negativos.
- Día en curso: solo se muestran horas transcurridas.
- Primera hora del día: su valor nominal es el acumulado de esa hora (el día arranca en cero).
- Mes con 28, 29, 30 o 31 días: la cantidad de barras se ajusta al mes.
- Mes en curso: solo hay barras hasta el día actual.
- Mes elegido sin registros: se muestra "Sin registros de energía para este mes."; si fallan ambas fuentes, error con "Reintentar".
- Cambio rápido de mes: solo se muestra el resultado del último mes elegido.
- Solo una de las dos series disponible: se muestra esa serie sin error.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: En la pestaña DIA el gráfico MUST mostrar, por cada intervalo horario, la energía generada en ese intervalo (valor nominal, no acumulado), para cada serie disponible.
- **FR-002**: El valor de cada intervalo horario MUST calcularse como la diferencia entre el acumulado de esa hora y el de la hora anterior.
- **FR-003**: El gráfico del día MUST no mostrar valores negativos; ante un acumulado decreciente el intervalo se trata como sin dato o cero.
- **FR-004**: Las horas sin dato MUST permanecer sin dato, sin inventar valores.
- **FR-005**: El detalle emergente en DIA MUST indicar hora y energía generada en el intervalo en kWh, por serie.
- **FR-006**: En la pestaña 1M el gráfico MUST mostrar, por cada día del mes, dos barras agrupadas lado a lado (Medidor principal y FusionSolar) con la energía generada ese día; si un día solo tiene una serie, MUST mostrarse solo esa barra.
- **FR-007**: En 1M los días sin dato MUST distinguirse de los días con generación cero.
- **FR-008**: En 1M el detalle emergente MUST indicar el día y la energía en kWh de cada serie disponible.
- **FR-013**: La pestaña 1M MUST ofrecer selector de mes (selector desplegable + flechas anterior/siguiente), con el mismo patrón que el selector de día de DIA; abre en el mes en curso y no permite meses futuros.
- **FR-014**: Al cambiar de mes el gráfico MUST mostrar estado de carga, y ante fallo de una fuente MUST seguir mostrando la otra serie con aviso.
- **FR-009**: El selector de rangos (DIA, 1M, 6M, 1A, TODO), la navegación por fecha, la leyenda de series (Medidor principal, FusionSolar) y el resumen (fecha, ingreso, acumulado histórico) MUST mantenerse.
- **FR-010**: Las pestañas 6M, 1A y TODO MUST conservar su comportamiento actual.
- **FR-011**: La suma de los valores nominales mostrados MUST coincidir con el total del período informado en el resumen (día y mes).
- **FR-012**: El eje vertical MUST escalarse a los valores nominales (máximo del intervalo), no al total acumulado.

### Key Entities

- **Lectura horaria acumulada**: energía acumulada del día a una hora determinada, por medidor (principal y FusionSolar).
- **Intervalo horario**: energía generada entre dos lecturas consecutivas; es lo que se grafica en DIA.
- **Registro diario**: energía generada en un día completo; es lo que se grafica como barra en 1M.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En un día soleado, el 100% de los gráficos DIA muestran forma de campana: valores mínimos de noche, un único máximo en horas centrales y descenso posterior.
- **SC-002**: La suma de los intervalos horarios coincide con la energía generada del día informada, con diferencia menor al 1%.
- **SC-003**: En 1M, la cantidad de barras es igual a la cantidad de días con dato del mes, y la suma coincide con el total mensual con diferencia menor al 1%.
- **SC-004**: El cliente puede identificar el día de mayor generación del mes y la hora pico del día en menos de 5 segundos.
- **SC-005**: Ningún gráfico DIA o 1M muestra valores negativos.
- **SC-006**: Las pestañas 6M, 1A y TODO y la navegación por fecha no presentan cambios visibles ni regresiones.

## Assumptions

- Los datos horarios actuales son acumulados del día por medidor; los valores nominales se derivan por diferencia entre horas consecutivas.
- Existen o pueden obtenerse registros diarios de energía del mes seleccionado; si hoy no están disponibles en la vista, se consumen de la misma fuente de datos de energía del parque.
- Los datos diarios de FusionSolar se obtienen de la misma fuente de energía del parque; si no existen para un día, ese día solo muestra el medidor principal.
- La forma del gráfico DIA (línea o área suavizada) se mantiene; solo cambia la magnitud graficada.
- El selector de mes de 1M elige cualquier mes pasado; no se limita la antigüedad (si no hay datos, se informa).
- Fuera de alcance: cambios en 6M, 1A, TODO, en otros gráficos de la aplicación, y en el cálculo del ingreso o del acumulado histórico.
