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
