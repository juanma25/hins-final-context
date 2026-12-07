# Contrato: Backend HINS usado por la feature

Base: `HINS_API_BASE_URL`, `Authorization: Bearer <token>` (cookie httpOnly, vía `apiFetch`).

| Método | Ruta | Uso | Roles backend (hoy) |
|---|---|---|---|
| GET | `/parques/{id}` | Valores actuales del parque | ADMIN, GDD_OWNER, AGC |
| PATCH | `/parques/{id}` | Datos generales y financieros (`UpdateParqueDto`, solo campos cambiados; `null` borra opcionales) | **ADMIN** |
| PUT | `/parques/{id}/foto` | Subir/reemplazar foto. `multipart/form-data`, campo `foto`, JPEG/PNG/WebP, ≤ 5 MB. 200 → `ParqueResponseDto`; 400 tipo inválido; 413 tamaño | **ADMIN** |
| GET | `/parques/{id}/foto` | Binario de la foto (requiere header Authorization). 404 sin foto | ADMIN, GDD_OWNER, AGC |
| GET | `/parques/{parqueId}/generacion-estimada` | `GeneracionEstimadaResponseDto[]` | ADMIN, GDD_OWNER, AGC |
| PUT | `/parques/{parqueId}/generacion-estimada` | `{ registros: [{anio, mes, energiaKwh}] }` (1–120, todo o nada; reemplaza existentes) | **ADMIN** |
| DELETE | `/parques/{parqueId}/generacion-estimada/{anio}/{mes}` | Borrar un mes vaciado | **ADMIN** |
| GET | `/parques/{parqueId}/escenarios` | `EscenarioResponseDto[]` | ADMIN, GDD_OWNER, AGC |
| POST | `/parques/{parqueId}/escenarios` | `CrearEscenarioDto` | **ADMIN** |
| PATCH | `/parques/{parqueId}/escenarios/{id}` | `ActualizarEscenarioDto` | **ADMIN** |

**Dependencia**: para cumplir FR-003 (AGC edita), el backend debe sumar `UsuarioRole.AGC` a las filas en negrita. Sin eso, AGC recibe 403 y el panel muestra el error de permisos.

Errores: 400 → mensaje del backend junto al panel; 401 → `/login`; 403 → "No tenés permisos para modificar este parque"; 404 → "Parque no encontrado"; 413 → "La foto supera los 5 MB".
