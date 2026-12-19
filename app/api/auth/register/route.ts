import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { callAppsScript } from '@/lib/apps-script'

export async function POST(request: Request) {
  try {
    const { username, email, password } = await request.json()
    if (!username || !email || !password) {
      return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Contraseña mínimo 6 caracteres' }, { status: 400 })
    }

    const passwordHash = await bcrypt.hash(password, 10)

    const result = await callAppsScript({
      action: 'addUser',
      username,
      email,
      passwordHash,
    })

    return NextResponse.json({ success: true, user: result })
  } catch (e: any) {
    console.error('register error', e)
    return NextResponse.json({ error: e.message || 'Error en el servidor' }, { status: 500 })
  }
}
