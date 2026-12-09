# Auditoría — Fase 5 (toma de datos en directo), 2026-12-08

Alcance: flujo de registro durante el partido (`src/live/*`, `src/state/useAppController.jsx`). Leído el código y recorrido un gol propio en el navegador (1024 px). **No** probado en un partido real ni en tablet.

## Toques por evento (contados en el código)
| Evento | Toques |
|---|---|
| Gol propio | 6: Gol → autor → fase → asistencia → zona de campo → portería (portería con «Sin portería») |
| Gol rival | 3: Registrar gol rival → fase → portería (opcional) |
| Acción de jugador | 3: Acciones → acción → jugador (+ zona y, en tiro a puerta, portería) |
| Tarjeta | 3: Tarjeta → tipo → jugador |

## Ya funciona bien (comprobado)
- Deshacer, línea «Último» con Editar / Cancelar, borrador que sobrevive a recargar (guion de la fase 6 de DISENO-TRANSFORMACION).
- Autor o asistente que no estaba en pista: avisado en `src/domain/checks.js:35`.
- Portería opcional («Sin portería») y asistencia opcional («Sin asistencia»).

## Hallazgos
| # | Hallazgo | Estado |
|---|---|---|
| F1 | La zona de campo de un gol no tenía salida: cerrarla cancelaba el gol entero (a diferencia de la portería). | **Corregido y verificado**: botón «Sin zona» (`PitchZonePicker` `onSkip`, `src/live/modals.jsx`; `src/App.jsx`). El gol se guarda con `zone: null`, que el resto de la app ya admite. |
| F2 | Tocar fuera de la ventana del asistente de gol también lo cancela y pierde lo ya elegido. | Observado al probar (hipótesis sobre la causa exacta: cierre por fondo de `Overlay`). Pendiente: valorar confirmar o conservar el progreso. |
| F3 | Un gol propio completo cuesta 6 toques. | Hipótesis: con zona y portería opcionales en un solo paso final se reduciría a 4. Validar en un partido real antes de tocar el flujo más usado. |

## Pendiente de verificar
- Tiempos y errores de registro en un partido real, en tablet.
- Funcionamiento sin conexión (la app guarda en IndexedDB; no se ha probado el corte de red).

---

# FASE 6 - Auditoria global (solo lectura, 2026-12-08)

Leyenda: [V] verificado leyendo codigo o ejecutando; [H] hipotesis sin comprobar.
No se ha cambiado codigo en esta fase. Bloques cubiertos: estadisticas y tecnica.
Pendientes: mapa de pantallas con uso real y necesidades por perfil (requieren abrir la app y hablar con Pablo).

## 6.1 Inventario de estadisticas [V]

Origen unico: eventos y contadores guardados por parte (`statsByHalf`, `goalEvents`, `zonedEvents`, `disciplineEvents`, `rotations`). Los totales se suman desde las partes.

| Familia | Metricas | Donde se calcula | Agregable entre partidos |
|---|---|---|---|
| Contadores por jugador | seconds, goals, assists, fouls, foulsReceived, yellow, red, saves, turnovers, recoveries, shotsOn, shotsOff, shotsPost | `match.js` emptyStats, `jugadores.js` | Si (suma) |
| Porteros | gkOneVsOne, gkInterceptions, gkDistOk, gkDistBad, paradas, goles encajados | `emptyStats`, `insights.goalkeeperRows` | Si, partidos antiguos cuentan 0 |
| Derivadas por jugador | finalizaciones (goles+tiros), eficacia, ritmos por 40' (goles, asist., finalizaciones, recup., perdidas, faltas) | `jugadores.aggregate` | Ritmos solo con >= 20' jugados; orientativo < 60' |
| +/- | balance por jugador, por parte, quintetos | `balancePartido.js`, `analisis.quintetBalance` | Si; usa la foto de pista (`onCourt`) de cada gol y se contrasta con rotaciones |
| Equipo por partido | gf, ga, finalizaciones, tiros a puerta, eficacia, perdidas/recup. por mitad de campo, % paradas, goles tardios/tempranos (5'), perdidas peligrosas (<=20"), recuperaciones que acaban en tiro (<=10") | `insights.matchMetrics` y `METRICS` (15 claves) | Media y tendencia (`averageMetrics`, `trend`) |
| Zonas | finalizaciones, goles, recup., perdidas, faltas por zona (gruesa y fina), porteria | `zonas.js`, `insights.zoneEfficiency`, `goalMouthCounts` | Si |
| Tiempo | goles por tramo de minutos, por fase de juego, momentos del partido, carga por ventanas | `analisis.js`, `insights.momentsOf`, `loadWindows` | Si |
| Resumen por partes | 1a / 2a / prorrogas / total / 2a-1a | `resumenPartes.js` | Solo dentro del partido |

Hallazgos de estadistica:
- E1 [V] `METRICS` tiene 15 claves, pero `matchMetrics` calcula mas (gfLate, gaLate, gfEarly, gaEarly, yellow, red, shotsOff, shotsPost, conceded). No son tendenciables ni usables como objetivo. Prioridad: baja.
- E2 [V] El filtro por quintetos del informe interactivo solo filtra goles; no hay minutos ni estadisticas por quinteto porque no existen: solo existe la foto de pista en cada gol. Un "rendimiento por quinteto" completo exigiria derivarlo de `rotations` (los datos estan, el calculo no). Prioridad: media.
- E3 [V] Los ritmos por 40' devuelven null por debajo de 20' jugados. Es correcto, pero en la tabla de temporada de un jugador con pocos minutos solo se ve "—". No es un fallo.
- E4 [H] No hay comparativa con el rival (todo es del equipo propio); si el entrenador quiere "nosotros vs ellos" por partido hay que ver si se registran tiros del rival. Sin comprobar.

## 6.2 Revision tecnica

- T1 [V] `src/state/useAppController.jsx`: 1930 lineas, 71 `useState` y unas 107 llamadas a hooks en un unico hook. Cualquier cambio de estado re-renderiza la app entera. Riesgo de mantenimiento ALTO, de rendimiento [H] (no medido). Camino seguro: extraer por dominios (wizard de gol, temporizador, entrenamientos) sin cambiar comportamiento, con los tests actuales como red.
- T2 [V] Bundle principal 685 KB (sin comprimir). Las librerias pesadas (xlsx, jspdf, html2canvas, firebase) ya se cargan bajo demanda con `import()`. Correcto. Nota: hay dos xlsx (`xlsx` y `xlsx-js-style`); el segundo solo se usa en `excel.js:376`. Prioridad: baja.
- T3 [V] Persistencia: IndexedDB con plan B en memoria, borrador autoguardado cada 5 s (`useAppController:434`) y copia de seguridad (`backup.js`). `DB_VERSION = 1` y no hay rutina de migracion: si el esquema cambia, no hay camino previsto. Prioridad: media (preparar antes de la fase 8).
- T4 [V] Sin llamadas de red en el codigo salvo `nube.js` (Firebase, plan gratuito) que se importa bajo demanda y se activa solo si hay `apiKey` en `nubeConfig`. Cumple "cero coste" mientras no se active. [H] No he comprobado si `nubeConfig` lleva una clave real ni que haya reglas de seguridad en Firestore.
- T5 [V] Dependencia `xlsx` desde `cdn.sheetjs.com` (tgz): si esa URL cae, `npm install` falla. Prioridad: baja.
- T6 [V] Pruebas: 19 ficheros de test en `npm test`, 158 pruebas pasando en el ultimo commit. No hay pruebas de la interfaz ni del flujo en directo; el flujo en directo solo se ha probado a mano (fase 5).
- T7 [H] Un tap fuera del modal cancela el asistente de gol (F2 de la fase 5): sigue sin validar en partido real.

## 6.3 Clasificacion

| Gravedad | Hallazgo |
|---|---|
| Critica | Ninguna encontrada |
| Alta | T1 (controlador monolitico) |
| Media | T3 (sin migraciones), E2 (quintetos sin minutos), T6 (sin pruebas del flujo en directo), T7/F2 |
| Baja | E1, T2, T5 |
| Hipotesis | E4, T4 (clave Firebase y reglas), rendimiento real de T1 |

## 6.4 Mapa de pantallas [V] (recorrido real en navegador, equipo demo, 2026-12-08)

Barra principal (8 destinos): Inicio | Directo | Partidos | Jugadores | Análisis | Informes | Entrenos | Equipo.
Por dentro son 5 vistas (`inicio`, `partido`, `plantilla`, `entrenamiento`, `historial`); "Partidos/Jugadores/Análisis/Informes/Entrenos" son pestañas del historial (`useAppController.jsx:1710-1728`).

| Destino | Contenido verificado | Salidas / acciones |
|---|---|---|
| Inicio | Resumen de temporada (balance, últimos 5), "Continuar partido a medias", aviso sin copia de seguridad, instalar PWA | Nuevo partido, Nuevo entrenamiento, Gestionar equipos |
| Directo (modo foco) | Reloj, marcador, faltas, 5 en pista + banquillo, acciones rápidas, modales de gol/zona/tarjeta | Salir |
| Partidos | Lista de partidos guardados con filtros y tarjeta | Exportar a Excel, informe por partido (con "Explorar datos") |
| Jugadores | Tabla de temporada, ficha por jugador | Exportar CSV, Comparar jugadores |
| Análisis | Subvistas: Temporada, Fases de gol, Zonas, y 5 visiones por perfil (Entrenador, Analista, Dirección, Físico, Anotador) | Descargar memoria (PDF) |
| Informes | Paquetes y exportaciones | Paquete .json, PDF completo / resumido / entrenador, CSV eventos, CSV jugadores, JSON |
| Entrenos | Lista de entrenamientos (vacía en demo) | Nuevo entrenamiento |
| Equipo | Plantilla, reglas del equipo, colores, cuenta en la nube, mantenimiento | Editar equipos, Copia de seguridad, Excel, Importar jugadores (.json), Buscar/forzar actualización |

Hallazgos del mapa:
- M1 [V] Las 5 visiones por perfil (Entrenador, Analista, Dirección, Físico, Anotador) existen dentro de Análisis, pero no hay vista de **porteros** ni de **preparador/psicólogo/fisio**. Prioridad: media; depende de qué perfiles usa Pablo (pendiente de confirmar con él).
- M2 [V] Exportaciones repartidas en 4 sitios: Partidos (Excel), Jugadores (CSV), Informes (PDF/CSV/JSON/paquete) y Equipo (Excel, copia de seguridad). Un entrenador no sabe dónde mirar. Prioridad: media.
- M3 [V] "Informes" y "Partidos" se solapan: el informe individual de un partido se abre desde la tarjeta del partido y, además, hay una pestaña Informes. Prioridad: baja.
- M4 [V] En Inicio avisa de que no hay copia de seguridad; los datos solo viven en el dispositivo. Es correcto, pero es el riesgo de datos más importante de toda la app (un borrado del navegador pierde la temporada). Prioridad: alta como riesgo, ya mitigado con el aviso y la copia manual.
- M5 [V] `src/nubeConfig.js` contiene una `apiKey` de Firebase real en un repo público. Una apiKey web de Firebase no es un secreto por diseño, pero la seguridad depende por completo de las reglas de Firestore, que **no he podido verificar** desde el código. [H] Hasta revisarlas, tratar la sincronización como "no confirmada segura". Prioridad: alta hasta comprobar reglas.
- M6 [H] No he probado la pantalla en tablet ni en móvil en esta fase (solo escritorio).

---

# FASE 7 - Propuestas de mejora priorizadas (2026-12-08)

Solo propuestas: nada implementado. Cada una cita el hallazgo que la origina. Esfuerzo: S (horas), M (1-2 sesiones), L (varias). Todas son locales y de coste cero. Ninguna toca datos historicos salvo P6 (migraciones), que exige copia previa.

| # | Propuesta | Origen | Impacto | Esfuerzo | Riesgo | Estado |
|---|---|---|---|---|---|---|
| P1 | Comprobar reglas de Firestore (Pablo, en consola Firebase). Si no se usa la nube, desactivarla quitando la `apiKey` | M5 | Alto (seguridad) | S | Bajo | Pendiente de Pablo |
| P2 | Recordatorio de copia de seguridad: tras cada partido guardado, ofrecer descargar el .json (sin automatismos ocultos) | M4 | Alto (perdida de datos) | S | Bajo | Propuesta |
| P3 | Validar F2/F3 en un partido real y, segun resultado, evitar que un toque fuera cancele el gol (pedir confirmacion si ya hay autor) | F2, F3, T7 | Alto en directo | S | Bajo | Hipotesis: falta partido real |
| P4 | Centro unico de exportaciones (una pantalla con todo: PDF, Excel, CSV, JSON, copia) y quitar los botones sueltos | M2, M3 | Medio | M | Bajo | Propuesta |
| P5 | Rendimiento por quinteto (minutos juntos, goles a favor/en contra por 40', balance) derivado de `rotations` | E2 | Medio-alto para el entrenador | M | Medio: hay que cuadrar con el +/- existente y probarlo | Propuesta |
| P6 | Sistema de migraciones de IndexedDB (`DB_VERSION` + funciones por version), con copia automatica previa en memoria | T3 | Medio, bloquea cambios futuros de esquema | M | Medio (toca datos): hacer copia primero | Propuesta |
| P7 | Vista de porteros (paradas, % paradas, 1c1, interceptaciones, distribucion) con los datos que ya se guardan | M1 | Medio | S-M | Bajo | Confirmar que Pablo la quiere |
| P8 | Trocear `useAppController.jsx` por dominios (asistente de gol, reloj, entrenos), sin cambiar comportamiento, con los 158 tests como red | T1 | Alto a largo plazo | L | Medio-alto: es el centro de la app | Hacer despues de P3 y con prueba manual de directo |
| P9 | Pruebas del flujo en directo (asistente de gol y reloj) como test de logica pura | T6 | Medio | M | Bajo | Propuesta, mejor junto a P8 |
| P10 | Completar `METRICS` con tarjetas, tiros fuera/palo, goles tempranos/tardios a favor | E1 | Bajo | S | Bajo | Propuesta |
| P11 | Informe interactivo: filtro por tipo de accion e intervalos de tiempo; exportar la vista filtrada | Fase 4 | Medio | M | Bajo | Pendiente de Pablo |
| P12 | Probar en tablet real y movil (diseno tactil, 20-42 px de foto circular) | M6 | Medio | S | Bajo | Hipotesis |

## Orden recomendado
1. **Ya (horas, bajo riesgo):** P2, P3 (tras un partido real), P10.
2. **Pablo debe hacer o decidir:** P1, P7, P11.
3. **Siguiente bloque:** P5, P4, P6.
4. **Estructural (solo con red de pruebas):** P9 y luego P8.

## Fuera de alcance deliberado
Nada de servicios de pago, ni subir datos a ningun sitio, ni cambios en el formato de los partidos ya guardados.

## Estado de ejecucion de las propuestas (2026-12-08)

| # | Estado | Verificacion |
|---|---|---|
| P2 | Hecho: al guardar un partido, si no hay copia en 7 dias, se abre el dialogo de copia (se puede cerrar) | Solo por lectura de codigo y build; no probado guardando un partido real |
| P3 | Hecho: en las ventanas fase/asistencia/zona del gol, un toque fuera ya no cancela (solo la X o Esc) | Build; no probado en tablet ni partido real |
| P4 | Hecho: bloque "Todo el club" en Informes (Excel, CSV jugadores, copia). Los botones antiguos siguen donde estaban | Visto en navegador |
| P5 | Hecho: tabla "Quintetos: minutos juntos y goles" en Analisis > Temporada. 3 tests nuevos | Visto en navegador con partido de prueba (minutos y goles coherentes) |
| P6 | Hecho: `src/migraciones.js` con linea base v1, copia previa y parada ante fallo. 4 tests nuevos | Visto: `schemaVersion = 1` tras arrancar, datos intactos |
| P10 | Hecho: 7 metricas mas en `METRICS` | Tests (165 pasan) |

Nota: un primer intento de P5 dejo la tabla definida pero sin colocar en pantalla; se detecto al verificar en navegador y se corrigio.

## FASE 8 - IA sin APIs de pago (2026-12-08)

### Decision
Reglas del proyecto: coste cero, nada a la nube sin permiso, la IA no es fuente de verdad. Por eso la primera capa **no usa modelo de lenguaje**: `src/asistente.js` interpreta la peticion con reglas (sinonimos en espanol), la convierte en una **herramienta cerrada** (`TOOLS`: metrica por partido, participacion, quintetos, resumen del ultimo partido) y ejecuta las funciones deterministas que ya existen (`matchMetrics`, `minutesShare`, `quintetPerformance`). Devuelve tabla + limites ("solo hay 3 partidos", "asociacion no es causalidad"). Si no entiende, lo dice; no inventa. Nunca ejecuta consultas libres (12.3.F). Visible en Analisis > Temporada > "Consultar los datos". 3 tests nuevos (168 en total); visto en navegador con el partido demo.

### Capas (12.4)
UI (`Consulta`) -> interprete (`interpretar`) -> herramientas (`TOOLS`) -> calculo determinista (`domain/insights.js`, `analisis.js`) -> presentacion de tabla y notas. El modelo de lenguaje, si se anade, solo ocupara un hueco opcional entre las herramientas y la presentacion: redactar en prosa los datos ya calculados.

### Comparativa de alternativas (NO verificada hoy)
No he consultado documentacion oficial ni precios actuales en esta sesion, asi que no afirmo limites ni costes de ningun proveedor. Lo que si es estructural:

| Opcion | Coste | Privacidad | Dependencia | Encaje |
|---|---|---|---|---|
| Reglas + herramientas (hecho) | 0 | Datos no salen del dispositivo | Ninguna | Cubre consultas A, F, H basicas |
| Modelo local (p. ej. Ollama en el ordenador de Pablo) | 0 en licencia, usa su hardware | Local | Instalar y mantener; no funciona en el movil/PWA sin servidor | Redactar resumenes de datos ya calculados. Calidad y velocidad: por probar |
| API con nivel gratuito | "Gratis" con limites y condiciones por comprobar | Los datos salen a un tercero | Alta (limites, cambios) | Solo con datos agregados y anonimos, con permiso expreso |
| API de pago | No permitido | - | - | Descartado |

### Siguiente paso recomendado (no hecho)
1. Interfaz `proveedor.redactar(hechos) -> texto` con el proveedor "reglas" por defecto y uno local opcional (solo `localhost`, sin claves en el cliente).
2. Validador: rechazar cualquier cifra del texto que no este en los hechos enviados (control de alucinaciones, 12.7).
3. Enviar siempre hechos agregados, sin nombres de jugadores salvo decision de Pablo.
4. RAG: no hace falta; un glosario fijo de metricas (`METRICS`) cubre las definiciones.
5. Mas herramientas: comparar partes (`resumenPartes.js`), comparar dos partidos, ficha de jugador (`jugadores.js`).

### Limites conocidos
Interprete por palabras clave: preguntas complejas o con varias metricas no se entienden. Sin pruebas con Pablo usando el panel en uso real.

### Fase 8b - IA libre con APIs gratuitas (2026-12-08, pedida por Pablo)
- **Que es:** panel opcional "Preguntar a una IA" (Analisis > Temporada). Proveedores en `src/ia.js`: Google Gemini (AI Studio), Groq y OpenRouter (modelos `:free`). Cada usuario pega **su propia clave gratuita**; no hay ninguna clave en el codigo ni en el repo.
- **Donde queda la clave:** IndexedDB del dispositivo (`ia:config`), excluida de copias, migracion y nube (`isTransientKey`). Va en cabecera, no en la URL. Aun asi esta en el cliente: no usar en dispositivos compartidos; hay boton "Borrar clave".
- **Que se envia (opt-in, visible en "Ver exactamente que se envia"):** medias por partido y metricas de los ultimos 5 partidos. Sin nombres de jugadores ni de rivales (test lo comprueba). Esos datos salen del dispositivo hacia el proveedor elegido.
- **Control de alucinaciones:** prompt de sistema que obliga a usar solo el contexto; despues se validan las cifras de la respuesta y se avisa de las que no constan en los datos enviados. Es un control parcial: no detecta afirmaciones sin numeros que sean falsas.
- **No verificado:** limites y condiciones de los planes gratuitos (fuentes contradictorias, no hay cifras fiables); nombres de modelo por defecto (editables); que cada proveedor permita llamadas desde el navegador (CORS). Probado solo con `fetch` simulado y la interfaz; **ninguna llamada real**, porque requiere una clave de Pablo.
- **Riesgo conocido:** los planes gratuitos de algunos proveedores pueden usar los datos enviados para mejorar sus modelos; hay que leer sus condiciones antes de activarlo. 4 tests nuevos (172 en total).

### Mejoras de captura en directo (2026-12-09, pedidas por Pablo)
- **Guardado visible:** junto a "Salir" aparece "Guardado HH:MM" (verde) o "No se pudo guardar: descarga una copia" (rojo) segun si el borrador llego a IndexedDB. Ya existia autoguardado cada 5 s y al minimizar; ahora se ve.
- **Avisos en directo** (`domain/avisosDirecto.js`): 4 min sin anotar nada con el reloj en marcha, goles sin fase, marcador distinto de los goles anotados. Solo avisan.
- **Evento retrasado:** "Editar" del ultimo registro admite "Ocurrio hace N segundos" (solo acciones con zona/tarjetas; los goles ya permitian cambiar el minuto exacto).
- **Resumen al finalizar:** "Esto es lo que tengo" (marcador, goles con detalle, tiros a puerta, perdidas/recuperaciones, faltas, jugadores con minutos) encima de los avisos de coherencia que ya existian.
- **Botones:** barra inferior en tablet/escritorio con circulos de 58 px, iconos de 26 y etiquetas de 12 px con mas contraste (movil igual que antes).
- **Ya existia y no se ha tocado:** Deshacer, Editar/Cancelar el ultimo, correccion de goles guardados desde Partidos, ajuste del reloj, marcador/faltas/pista en pantalla, aviso de tiempo largo en pista.
- **No hecho:** gol en 1-2 toques (punto 1.1), modo dos dispositivos (7), aviso de reloj parado. No validado en tablet ni partido real. Se probo en navegador: indicador de guardado y resumen de cierre; el aviso de inactividad y "hace N s" solo con tests/lectura.

### Analisis ampliado del informe + IA sobre el informe (2026-12-09)
Boton **"Análisis e IA"** en la barra del informe de un partido (Partidos > Crear informe). `src/informeAvanzado.js` (determinista, sin IA):
- **Contexto por cifra:** cada metrica frente a la media de los otros partidos, con aviso de "muestra pequena" (<5 partidos) y color mejor/peor.
- **Segun el marcador:** tiempo, goles a favor/en contra y ritmo por 40' ganando, empatando o perdiendo (solo con >=5' en el estado; goles sin minuto se excluyen y se avisa).
- **Tras un gol:** en 2 min, cuantas veces encajamos tras marcar y respondemos/encajamos tras encajar.
- **Jugador x fase de gol:** goles y asistencias por fase.
- **Fiabilidad:** nivel y huecos (sin rotaciones, zonas, minutos, fases) que hacen enganosa una comparacion.
- **Glosario:** definicion de cada metrica (tambien al pasar el cursor).
- **IA sobre el informe:** mismo panel de clave propia gratuita, pero el contexto es el de ese partido (jugadores solo por dorsal, sin nombres ni rival) con su glosario; las cifras de la respuesta se validan contra ese contexto.
- **Ya existia:** ritmo por 40' por jugador con aviso de muestra baja (Jugadores), CSV de eventos y JSON en bruto, quintetos por 40', hechos destacados.
- **No hecho:** minutos de banquillo/cargas en el informe, rendimiento 5x4/inferioridad y por faltas del rival, tendencias entre temporadas. Probado en navegador con el partido demo (1 solo partido, sin referencia); la IA solo con fetch simulado.

### Completado el analisis ampliado (2026-12-09)
- **Carga y banquillo** (informe > Analisis e IA): minutos jugados, minutos fuera (duracion - jugado), racha maxima y media en pista, rachas de 4' o mas. Sin rotaciones no hay rachas (se avisa).
- **Faltas por parte y situaciones numericas:** contadores de faltas por parte con limite (6 por defecto, no se guarda la regla del equipo); goles en ABP/5x4/4x5/etc.; rojas propias y goles en contra en los 2 min siguientes (**estimado**).
- **Evolucion entre temporadas** (Analisis > Temporada, solo con 2+ temporadas): media por partido de cada metrica por temporada y sentido del ultimo cambio; avisa si alguna tiene <5 partidos.
- **Limites que siguen:** no se puede medir rendimiento segun faltas acumuladas del rival (solo hay contadores por parte, sin minuto) ni la superioridad por expulsion rival (no se guarda en el partido). Para poder hacerlo habria que registrar esos datos en directo (cambio de datos nuevo y aditivo, no hecho).
- Verificado en navegador con partido demo y uno clonado de otra temporada; 183 tests.

### Faltas con minuto y expulsiones rivales (2026-12-09)
- **Regla aplicada (confirmada por Pablo):** limite 5 faltas por parte; la 6a es doble penalti (10 m). `LIMITE_FALTAS = 5` en `informeAvanzado.js` = "con 5 acumuladas la siguiente es 10 m". La regla del equipo (`foulsForDoublePenalty`, 6 por defecto) sigue siendo la del contador en pantalla.
- **Registro en directo (campos nuevos y aditivos del partido):** `foulEvents` [{side: "us"|"rival", half, remaining}] y `rivalExpulsionEvents` [{half, remaining}]. Se deducen de los contadores de faltas (cubre falta manual, automatica por accion de jugador y deshacer: al restar se quita la ultima) y del boton "Expulsion rival". Van en el borrador y en el JSON del partido; solo se guardan si no estan vacios, asi los partidos antiguos no cambian.
- **Analisis:** "El rival llego a 5 faltas con X min por jugar: desde ahi N goles a favor / M en contra, faltas posteriores, goles de doble penalti" (y lo mismo para nosotros) y "Superioridad por expulsion del rival: veces, minutos, goles a favor/en contra, resuelta con gol". Tambien en el contexto de la IA.
- **Limites:** los partidos anteriores no tienen minutos de faltas (solo contadores). Una correccion manual de faltas de otra parte usa el reloj actual. La inferioridad propia sigue estimada con rojas. Verificado en navegador (borrador con 5 faltas rival, 1 nuestra, 1 expulsion) y con tests (185); no con un partido real.

### Fase 6 (necesidades por perfil) y P1 (2026-12-09)
- **Vista de porteros (M1/P7):** Analisis > Porteros (`visiones/GoalkeeperView.jsx`, `goalkeeperSeason` en `insights.js`): por portero, partidos, minutos, paradas, encajados en pista, % paradas, encajados por 40', 1c1, interceptaciones, distribucion y ultimos 5 partidos. Solo usa lo ya guardado; no hay tiros rivales, asi que el % de paradas es aproximado. 1 test nuevo (186). Visto en navegador con el partido demo.
- **Preparador/psicologo/fisio (M1):** el fisico ya tiene la pestana Fisico (carga, tandas, RPE). Psicologo/fisio: no hay datos en la app que mostrar; no se ha inventado vista. Queda por confirmar con Pablo que mas necesita cada perfil.
- **P1 (Firestore):** sondeo de solo lectura sin sesion contra el proyecto de `nubeConfig.js` (2 rutas): respuesta 403 PERMISSION_DENIED en ambas. Eso confirma que un visitante anonimo no lee; **no** confirma que un usuario con sesion no pueda leer datos de otro, ni las reglas de escritura. Eso solo se ve en la consola de Firebase (Pablo). La apiKey NO se ha quitado: romperia la sincronizacion que usa Pablo. El proyecto se comparte con otra app (Aurel), asi que cualquier cambio de reglas la afecta.
