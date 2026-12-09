# Correos de acceso de Samsaragammon (Supabase Auth)

9 dic 2026. El juego entra con un código de 6 dígitos (`signInWithOtp` +
`verifyOtp`), no con enlace ni contraseña. Por eso las dos plantillas
muestran `{{ .Token }}` y no llevan enlaces.

| Plantilla en Supabase (Authentication → Emails → Templates) | Archivo | Asunto |
| --- | --- | --- |
| Confirm signup (primer acceso de un correo nuevo) | `confirm-signup.html` | `Samsaragammon · Tu código / Your code` |
| Magic Link (accesos siguientes) | `magic-link.html` | `Samsaragammon · Tu código / Your code` |

Siguen las recomendaciones de Supabase para no caer en spam: sin
imágenes, sin enlaces, sin lemas ni texto promocional, asunto corto.

"Recuperar el acceso" no necesita plantilla propia: sin contraseña, basta
con pedir un código nuevo desde cualquier dispositivo.

Caducidad: si se cambia la duración del código en Supabase (por defecto
1 hora), actualizar la frase "Caduca en una hora".
