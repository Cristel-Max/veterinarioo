"""Pruebas funcionales de extremo a extremo (Playwright).
Uso:  npm run serve:prod  (en otra terminal)  y luego  python3 tests/e2e.py http://localhost:3000
"""
import sys, json, base64, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
results = []

def check(name, ok, detail=''):
    results.append({'name': name, 'ok': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))

def login(pg, email, password):
    pg.goto(BASE + '/acceso'); pg.fill('#loginEmail', email); pg.fill('#loginPassword', password)
    pg.click('button[type=submit]'); pg.wait_for_timeout(900)

def logout(pg):
    pg.click('.profile-chip'); pg.click('.logout-button'); pg.wait_for_timeout(500)

ADMIN = ('admin@vetcare.pe', 'VetCare2026!'); VET = ('vet@vetcare.pe', 'Vet2026!'); CLIENT = ('maria@email.com', 'Cliente2026!')

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 820})
    # Las fuentes de Google se sustituyen por CSS vacío para que las pruebas no dependan de internet.
    ctx.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(status=200, body='', content_type='text/css'))
    ctx.route('**/fonts.gstatic.com/**', lambda r: r.fulfill(status=200, body=''))
    pg = ctx.new_page()
    api_headers = []
    pg.on('request', lambda r: api_headers.append((r.url, r.method, r.headers.get('authorization'))) if '/api/' in r.url else None)

    # --- Rutas públicas y 404 ---
    pg.goto(BASE + '/'); pg.wait_for_timeout(600)
    check('RT-01 La portada pública carga sin sesión', pg.is_visible('text=VetCare'))
    pg.goto(BASE + '/ruta-que-no-existe'); pg.wait_for_timeout(400)
    check('RT-02 Ruta inexistente muestra la página 404', pg.is_visible('text=Esta página no existe'))
    pg.goto(BASE + '/servicios/vacunacion'); pg.wait_for_timeout(500)
    pg.click('header nav >> text=Nosotros'); pg.wait_for_timeout(700)
    check('RT-03 Ruta con parámetro (/servicios/:slug) y salto a sección', pg.evaluate('window.scrollY') > 0 and pg.url.endswith('#nosotros'))

    # --- AuthGuard + returnUrl ---
    pg.goto(BASE + '/app/citas'); pg.wait_for_timeout(500)
    check('GD-01 AuthGuard: /app/citas sin sesión redirige al login con returnUrl', '/acceso' in pg.url and 'returnUrl=%2Fapp%2Fcitas' in pg.url, pg.url)

    # --- Login inválido y JWT ---
    pg.fill('#loginEmail', 'admin@vetcare.pe'); pg.fill('#loginPassword', 'incorrecta'); pg.click('button[type=submit]'); pg.wait_for_timeout(600)
    check('JW-01 Credenciales incorrectas muestran error de la API', pg.is_visible('text=El correo o la contraseña no coinciden'))
    api_headers.clear()
    pg.fill('#loginPassword', ADMIN[1]); pg.click('button[type=submit]'); pg.wait_for_timeout(1000)
    check('GD-02 Tras iniciar sesión vuelve a la ruta pedida (/app/citas)', pg.url.endswith('/app/citas'), pg.url)
    token = pg.evaluate("localStorage.getItem('vetcare-jwt')")
    payload = json.loads(base64.urlsafe_b64decode(token.split('.')[1] + '==')) if token else {}
    check('JW-02 El JWT queda guardado en localStorage con rol y expiración', token and payload.get('role') == 'Administrador' and payload.get('exp', 0) > time.time())
    login_call = [h for h in api_headers if h[0].endswith('/auth/login')]
    data_calls = [h for h in api_headers if '/auth/' not in h[0]]
    check('JW-03 Interceptor: /auth/login no lleva token', login_call and all(h[2] is None for h in login_call))
    check('JW-04 Interceptor: las demás peticiones llevan "Authorization: Bearer"', data_calls and all(h[2] and h[2].startswith('Bearer ') for h in data_calls), f'{len(data_calls)} peticiones')

    # --- LoginGuard ---
    pg.goto(BASE + '/acceso'); pg.wait_for_timeout(500)
    check('GD-03 LoginGuard: con sesión activa /acceso redirige a /app', pg.url.rstrip('/').endswith('/app'), pg.url)

    # --- Panel por rol + RoleGuard (administrador) ---
    pg.goto(BASE + '/app'); pg.wait_for_timeout(700)
    check('RL-01 El administrador carga el panel de administración', pg.is_visible('text=Usuarios del sistema'))
    check('RL-02 El menú muestra "Usuarios" solo al administrador (directiva appHasRole)', pg.is_visible('.side-nav >> text=Usuarios'))

    # --- CRUD usuarios (admin) ---
    pg.click('.side-nav >> text=Usuarios'); pg.wait_for_timeout(700)
    check('API-01 GET /users: tabla dinámica con usuarios', pg.locator('tbody tr').count() >= 3)
    pg.click('text=+ Nuevo usuario'); pg.fill('#userName', 'Dr. Luis Paredes'); pg.fill('#userEmail', 'luis@vetcare.pe'); pg.fill('#userPhone', '900 111 222')
    pg.select_option('#userRole', 'Veterinario'); pg.fill('#userPassword', 'Vet12345!'); pg.click('button:has-text("Crear usuario")'); pg.wait_for_timeout(800)
    check('API-02 POST /users: crea un veterinario', pg.is_visible('tr:has-text("Dr. Luis Paredes")'))
    pg.click('tr:has-text("Dr. Luis Paredes") >> text=Editar'); pg.fill('#userName', 'Dr. Luis A. Paredes'); pg.click('button:has-text("Guardar cambios")'); pg.wait_for_timeout(800)
    check('API-03 PUT /users/:id: edita el usuario', pg.is_visible('tr:has-text("Dr. Luis A. Paredes")'))
    check('API-04 El administrador no puede eliminarse a sí mismo (sin botón)', pg.locator('tr:has-text("Administrador VetCare") >> text=Eliminar').count() == 0)
    pg.once('dialog', lambda d: d.accept()); pg.click('tr:has-text("Dr. Luis A. Paredes") >> text=Eliminar'); pg.wait_for_timeout(800)
    check('API-05 DELETE /users/:id: elimina el usuario', not pg.is_visible('tr:has-text("Dr. Luis A. Paredes")'))

    # --- CRUD mascotas (admin) ---
    pg.goto(BASE + '/app/mascotas'); pg.wait_for_timeout(700)
    pg.click('text=+ Registrar mascota'); pg.fill('#petName', 'Toby'); pg.select_option('#species', 'Perro'); pg.select_option('#sex', 'Macho'); pg.fill('#age', '2')
    pg.fill('#ownerName', 'Carlos Pérez'); pg.fill('#ownerPhone', '987 111 222'); pg.fill('#ownerEmail', 'carlos@email.com')
    pg.click('text=Guardar mascota'); pg.wait_for_timeout(1000)
    check('API-06 POST /pets: registra la mascota y muestra su DNI digital con QR', pg.is_visible('.dni-card') and pg.is_visible('.dni-qr img') and 'VC-' in pg.inner_text('.dni-code'), pg.inner_text('.dni-code'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.click('tr:has-text("Toby") >> text=Editar'); pg.fill('#petName', 'Toby Jr'); pg.click('text=Guardar cambios'); pg.wait_for_timeout(800)
    check('API-07 PUT /pets/:id: edita la mascota', pg.is_visible('tr:has-text("Toby Jr")'))
    pg.click('tr:has-text("Toby Jr") >> text=Ver ficha'); pg.wait_for_timeout(800)
    check('RT-04 Ruta anidada con parámetro /app/mascotas/:id muestra la ficha', '/app/mascotas/' in pg.url and pg.is_visible('text=FICHA DEL PACIENTE') and pg.is_visible('.dni-card'))
    pg.goto(BASE + '/app/mascotas/id-inexistente'); pg.wait_for_timeout(700)
    check('API-08 Error 404 de la API se muestra con mensaje legible', pg.is_visible('text=Mascota no encontrada'))
    pg.goto(BASE + '/app/mascotas'); pg.wait_for_timeout(600)
    pg.once('dialog', lambda d: d.accept()); pg.click('tr:has-text("Toby Jr") >> text=Eliminar'); pg.wait_for_timeout(800)
    check('API-09 DELETE /pets/:id: elimina la mascota', not pg.is_visible('tr:has-text("Toby Jr")'))
    logout(pg)
    check('JW-05 Cerrar sesión elimina el JWT', pg.evaluate("localStorage.getItem('vetcare-jwt')") is None and '/acceso' in pg.url)

    # --- Veterinario ---
    login(pg, *VET)
    check('RL-03 El veterinario carga su propio panel', pg.is_visible('text=PÁGINA PRINCIPAL · VETERINARIA'))
    check('RL-04 El veterinario no ve "Usuarios" en el menú', pg.locator('.side-nav >> text=Usuarios').count() == 0)
    pg.goto(BASE + '/app/usuarios'); pg.wait_for_timeout(700)
    check('GD-04 RoleGuard: el veterinario en /app/usuarios ve "Acceso denegado"', pg.is_visible('text=Acceso denegado'))
    pg.goto(BASE + '/app/mascotas'); pg.wait_for_timeout(700)
    check('RL-05 El veterinario ve todas las mascotas y no puede eliminar', pg.locator('tbody tr').count() >= 3 and pg.locator('text=Eliminar').count() == 0)
    pg.goto(BASE + '/app/historial?pet=pet-luna'); pg.wait_for_timeout(800)
    pg.fill('#recordReason', 'Control de peso'); pg.fill('#diagnosis', 'Peso adecuado'); pg.fill('#treatment', 'Dieta balanceada')
    pg.click('button:has-text("Guardar en el historial")'); pg.wait_for_timeout(900)
    check('API-10 POST /records: el veterinario registra una atención', pg.is_visible('text=Control de peso'))
    logout(pg)

    # --- Cliente ---
    login(pg, *CLIENT)
    check('RL-06 El cliente carga su panel', pg.is_visible('text=Mis mascotas') and pg.is_visible('text=Reservar cita'))
    pg.goto(BASE + '/app/usuarios'); pg.wait_for_timeout(700)
    check('GD-05 RoleGuard: el cliente en /app/usuarios ve "Acceso denegado"', pg.is_visible('text=Acceso denegado'))
    pg.goto(BASE + '/app/mascotas'); pg.wait_for_timeout(700)
    check('RL-07 El cliente solo ve sus mascotas (sin Milo ni Rocky) y no puede eliminar', pg.locator('tbody tr').count() == 1 and pg.is_visible('tr:has-text("Luna")') and pg.locator('text=Eliminar').count() == 0)
    pg.goto(BASE + '/app/historial?pet=pet-luna'); pg.wait_for_timeout(800)
    check('RL-08 El cliente consulta el historial pero no ve el formulario de registro', pg.is_visible('text=Control de peso') and pg.locator('text=Registrar atención').count() == 0)
    pg.goto(BASE + '/app/citas'); pg.wait_for_timeout(800)
    pg.select_option('#appointmentPet', index=1)
    booked_date = time.strftime('%Y-%m-%d', time.localtime(time.time() + 6 * 86400))
    pg.fill('#appointmentDate', booked_date); pg.dispatch_event('#appointmentDate', 'change'); pg.wait_for_timeout(500)
    pg.click('.time-option >> text=09:00'); pg.click('button:has-text("Confirmar cita")'); pg.wait_for_timeout(900)
    check('API-11 POST /appointments: el cliente reserva una cita', pg.is_visible('text=La cita quedó reservada'))
    pg.fill('#appointmentDate', booked_date); pg.dispatch_event('#appointmentDate', 'change'); pg.wait_for_timeout(600)
    check('API-12 GET /appointments/availability: el horario reservado queda deshabilitado', pg.locator('.time-option:has-text("09:00")').is_disabled())
    pg.once('dialog', lambda d: d.accept()); pg.locator('.agenda-item:has-text("Luna") >> text=Cancelar').last.click(); pg.wait_for_timeout(800)
    check('API-13 PUT /appointments/:id: cancelar libera el horario', not pg.locator('.time-option:has-text("09:00")').is_disabled())
    pg.goto(BASE + '/app/perfil'); pg.wait_for_timeout(600)
    pg.fill('#profilePhone', '955 123 456'); pg.click('button:has-text("Guardar cambios")'); pg.wait_for_timeout(800)
    check('API-14 PUT /auth/me: el cliente actualiza su perfil', pg.is_visible('text=Tu perfil se actualizó correctamente'))
    pg.goto(BASE + '/app/ruta-rara'); pg.wait_for_timeout(600)
    check('RT-05 Ruta inexistente dentro de /app muestra 404 sin perder el menú', pg.is_visible('text=Esta página no existe') and pg.is_visible('.side-nav'))

    # --- Expiración del token ---
    good = pg.evaluate("localStorage.getItem('vetcare-jwt')")
    head, body_, sig = good.split('.')
    data = json.loads(base64.urlsafe_b64decode(body_ + '=='))
    data['exp'] = int(time.time()) - 60
    expired = '.'.join([head, base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('='), sig])
    pg.evaluate("t => localStorage.setItem('vetcare-jwt', t)", expired)
    pg.goto(BASE + '/app/mascotas'); pg.wait_for_timeout(800)
    check('JW-06 Token vencido: el AuthGuard redirige al login con aviso de sesión expirada', '/acceso' in pg.url and pg.is_visible('text=Tu sesión expiró'), pg.url)
    forged = '.'.join([head, body_, 'firmaInvalidaFirmaInvalida'])
    pg.evaluate("t => localStorage.setItem('vetcare-jwt', t)", forged)
    pg.evaluate("() => localStorage.setItem('vetcare-user', JSON.stringify({id:'user-maria',fullName:'María',email:'maria@email.com',phone:'1',role:'Cliente'}))")
    pg.goto(BASE + '/app/mascotas'); pg.wait_for_timeout(1000)
    check('JW-07 Token con firma inválida: el interceptor recibe 401, cierra la sesión y redirige', '/acceso' in pg.url and pg.evaluate("localStorage.getItem('vetcare-jwt')") is None, pg.url)

    # --- Móvil ---
    login(pg, *CLIENT); pg.set_viewport_size({'width': 390, 'height': 780}); pg.goto(BASE + '/app'); pg.wait_for_timeout(700)
    check('UI-01 En móvil aparece la barra de navegación inferior', pg.is_visible('.mobile-nav'))
    b.close()

passed = sum(r['ok'] for r in results)
print(f'\nRESULTADO: {passed}/{len(results)} pruebas aprobadas')
json.dump({'total': len(results), 'passed': passed, 'results': results}, open('tests/e2e-results.json', 'w'), ensure_ascii=False, indent=2)
sys.exit(0 if passed == len(results) else 1)
