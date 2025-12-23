import { useEffect, useMemo, useState, useRef } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

// Komponen bintang untuk background animasi
const StarBackground = () => {
  const canvasRef = useRef(null)
  const animationRef = useRef(null)
  const starsRef = useRef([])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    
    const resizeCanvas = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      initStars()
    }
    
    const initStars = () => {
      const stars = []
      const starCount = Math.min(300, Math.floor((canvas.width * canvas.height) / 5000))
      
      for (let i = 0; i < starCount; i++) {
        stars.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          size: Math.random() * 3 + 0.5,
          speed: Math.random() * 0.8 + 0.3,
          opacity: Math.random() * 0.7 + 0.3,
          twinkleSpeed: Math.random() * 0.05 + 0.02,
          twinkleDirection: Math.random() > 0.5 ? 1 : -1
        })
      }
      
      starsRef.current = stars
    }
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      
      // Draw gradient background
      const gradient = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        0,
        canvas.width / 2,
        canvas.height / 2,
        Math.max(canvas.width, canvas.height) / 2
      )
      gradient.addColorStop(0, 'rgba(10, 10, 40, 0.1)')
      gradient.addColorStop(0.3, 'rgba(5, 5, 20, 0.3)')
      gradient.addColorStop(1, 'rgba(0, 0, 10, 0.7)')
      
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      
      // Draw stars
      starsRef.current.forEach(star => {
        // Update star position
        star.y += star.speed
        if (star.y > canvas.height) {
          star.y = 0
          star.x = Math.random() * canvas.width
        }
        
        // Twinkle effect
        star.opacity += star.twinkleSpeed * star.twinkleDirection
        if (star.opacity > 1 || star.opacity < 0.3) {
          star.twinkleDirection *= -1
          star.opacity = Math.max(0.3, Math.min(1, star.opacity))
        }
        
        // Draw star with glow effect
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2)
        
        // Inner bright circle
        const gradient = ctx.createRadialGradient(
          star.x, star.y, 0,
          star.x, star.y, star.size * 2
        )
        gradient.addColorStop(0, `rgba(255, 255, 255, ${star.opacity})`)
        gradient.addColorStop(0.7, `rgba(200, 220, 255, ${star.opacity * 0.5})`)
        gradient.addColorStop(1, 'rgba(100, 150, 255, 0)')
        
        ctx.fillStyle = gradient
        ctx.fill()
      })
      
      animationRef.current = requestAnimationFrame(animate)
    }
    
    resizeCanvas()
    animate()
    
    window.addEventListener('resize', resizeCanvas)
    
    return () => {
      window.removeEventListener('resize', resizeCanvas)
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [])
  
  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-2"
      style={{ pointerEvents: 'none' }}
    />
  )
}

const DEFAULT_SYMBOLS = ['P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 
                         'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 
                         'L', 'M', 'N', 'O', 'A1', 'B1', 'C1', 'D1', 'E1', 'F1',
                         'G1', 'H1', 'I1', 'J1', 'K1', 'L1', 'M1', 'N1', 'O1']

const operatorInfo = {
  '!': { precedence: 5, assoc: 'right', arity: 1, fn: (a) => !a },
  '&': { precedence: 4, assoc: 'left', arity: 2, fn: (a, b) => a && b },
  '^': { precedence: 3, assoc: 'left', arity: 2, fn: (a, b) => (!!a) !== (!!b) },
  '|': { precedence: 2, assoc: 'left', arity: 2, fn: (a, b) => a || b },
  '->': { precedence: 1, assoc: 'right', arity: 2, fn: (a, b) => !a || b },
  '<->': { precedence: 0, assoc: 'left', arity: 2, fn: (a, b) => (!!a) === (!!b) },
}

function normalizeSymbols(expr) {
  return expr
    .replace(/⇔|↔|<=>/g, '<->')
    .replace(/→|=>/g, '->')
    .replace(/¬|~/g, '!')
    .replace(/∧|⋅|·/g, '&')
    .replace(/∨/g, '|')
    .replace(/⊕/g, '^')
    .replace(/\bNOT\b/gi, '!')
    .replace(/\bAND\b/gi, '&')
    .replace(/\bOR\b/gi, '|')
    .replace(/\bXOR\b/gi, '^')
    .trim()
}

function tokenize(expr) {
  if (!expr) return []
  const normalized = normalizeSymbols(expr)
  const tokenRegex =
    /(<->|->|!|\^|&|\||\(|\)|[A-Za-z][A-Za-z0-9_]*|T|F)/g
  const tokens = normalized.match(tokenRegex)
  if (!tokens) throw new Error('Ekspresi tidak dikenali')
  return tokens
}

function toPostfix(tokens) {
  const output = []
  const stack = []

  tokens.forEach((token, idx) => {
    if (token in operatorInfo) {
      const op = operatorInfo[token]
      while (stack.length) {
        const top = stack[stack.length - 1]
        if (!(top in operatorInfo)) break
        const topOp = operatorInfo[top]
        const higher =
          (op.assoc === 'left' && op.precedence <= topOp.precedence) ||
          (op.assoc === 'right' && op.precedence < topOp.precedence)
        if (higher) {
          output.push(stack.pop())
        } else {
          break
        }
      }
      stack.push(token)
    } else if (token === '(') {
      stack.push(token)
    } else if (token === ')') {
      while (stack.length && stack[stack.length - 1] !== '(') {
        output.push(stack.pop())
      }
      if (stack.length === 0) {
        throw new Error('Kurung buka/tutup tidak seimbang')
      }
      stack.pop()
    } else {
      output.push(token)
    }

    if (idx > 0) {
      const prev = tokens[idx - 1]
      const prevIsOperand =
        !(prev in operatorInfo) && prev !== '(' && prev !== ')'
      const currentIsOperand =
        !(token in operatorInfo) && token !== '(' && token !== ')'
      if (prevIsOperand && currentIsOperand) {
        throw new Error('Butuh operator di antara dua operand')
      }
    }
  })

  while (stack.length) {
    const op = stack.pop()
    if (op === '(' || op === ')') {
      throw new Error('Kurung buka/tutup tidak seimbang')
    }
    output.push(op)
  }

  return output
}

function buildEvaluator(rawExpr, variables) {
  const trimmed = rawExpr.trim()
  if (!trimmed) return { error: 'Masukkan ekspresi' }
  try {
    const tokens = tokenize(trimmed)
    const postfix = toPostfix(tokens)
    
    // Cek apakah semua variabel dalam ekspresi tersedia
    const usedVariables = tokens.filter(token => 
      /^[A-Za-z][A-Za-z0-9_]*$/.test(token) && 
      !['T', 'F'].includes(token.toUpperCase())
    ).map(v => v.toUpperCase())
    
    const missingVariables = usedVariables.filter(v => 
      !variables.some(varName => varName.toUpperCase() === v)
    )
    
    if (missingVariables.length > 0) {
      return { 
        error: `Variabel tidak ditemukan: ${missingVariables.join(', ')}` 
      }
    }
    
    return {
      evaluate: (assignment) => evaluatePostfix(postfix, assignment, variables),
    }
  } catch (err) {
    return { error: err.message }
  }
}

function evaluatePostfix(postfix, assignment, variables) {
  const stack = []
  for (const token of postfix) {
    if (token in operatorInfo) {
      const { arity, fn } = operatorInfo[token]
      if (arity === 1) {
        const a = stack.pop()
        stack.push(fn(a))
      } else {
        const b = stack.pop()
        const a = stack.pop()
        stack.push(fn(a, b))
      }
    } else {
      const upper = token.toUpperCase()
      if (upper === 'T') {
        stack.push(true)
      } else if (upper === 'F') {
        stack.push(false)
      } else {
        const idx = variables.findIndex(
          (v) => v.toUpperCase() === upper.toUpperCase(),
        )
        if (idx === -1) throw new Error(`Variabel ${token} tidak ditemukan`)
        stack.push(assignment[variables[idx]])
      }
    }
  }
  if (stack.length !== 1) throw new Error('Ekspresi tidak valid')
  return stack[0]
}

function generateAssignments(count, names) {
  const rows = []
  // Batasi maksimal 1024 baris untuk performa
  const total = Math.min(2 ** count, 1024)
  for (let i = 0; i < total; i += 1) {
    const assignment = {}
    for (let bit = 0; bit < count; bit += 1) {
      assignment[names[bit]] = Boolean((i >> (count - bit - 1)) & 1)
    }
    rows.push(assignment)
  }
  return rows
}

function formatBoolean(value) {
  return value ? 'T' : 'F'
}

function App() {
  const [variableCount, setVariableCount] = useState(3)
  const [variableNames, setVariableNames] = useState(DEFAULT_SYMBOLS.slice(0, 3))
  const [expressions, setExpressions] = useState([
    { id: 1, value: 'P -> Q' },
    { id: 2, value: '(P & Q) | R' },
  ])
  const [notification, setNotification] = useState(null)
  const [maxRowsWarning, setMaxRowsWarning] = useState(false)

  useEffect(() => {
    setVariableNames((prev) => {
      const updated = [...prev]
      if (variableCount > prev.length) {
        const needed = variableCount - prev.length
        for (let i = 0; i < needed; i += 1) {
          updated.push(DEFAULT_SYMBOLS[(prev.length + i) % DEFAULT_SYMBOLS.length])
        }
      } else if (variableCount < prev.length) {
        updated.length = variableCount
      }
      return updated
    })
    
    // Tampilkan peringatan jika terlalu banyak baris
    const totalRows = 2 ** variableCount
    setMaxRowsWarning(totalRows > 1024)
  }, [variableCount])

  // Fungsi untuk validasi variabel
  const validateExpressions = () => {
    let isValid = true
    let errorMessage = ''
    
    expressions.forEach(expr => {
      if (expr.value.trim()) {
        try {
          const tokens = tokenize(expr.value)
          const usedVariables = tokens.filter(token => 
            /^[A-Za-z][A-Za-z0-9_]*$/.test(token) && 
            !['T', 'F'].includes(token.toUpperCase())
          ).map(v => v.toUpperCase())
          
          const missingVariables = usedVariables.filter(v => 
            !variableNames.some(varName => varName.toUpperCase() === v)
          )
          
          if (missingVariables.length > 0) {
            isValid = false
            errorMessage = `Ekspresi "${expr.value}" menggunakan variabel yang tidak didefinisikan: ${missingVariables.join(', ')}`
          }
        } catch (err) {
          isValid = false
          errorMessage = `Ekspresi "${expr.value}" tidak valid: ${err.message}`
        }
      }
    })
    
    if (!isValid) {
      setNotification({
        type: 'error',
        message: errorMessage
      })
      setTimeout(() => setNotification(null), 5000)
      return false
    }
    
    setNotification({
      type: 'success',
      message: 'Semua ekspresi valid! Tabel kebenaran telah dihitung.'
    })
    setTimeout(() => setNotification(null), 3000)
    return true
  }

  const parsedExpressions = useMemo(() => {
    return expressions.map((expr) => ({
      ...expr,
      ...buildEvaluator(expr.value, variableNames),
    }))
  }, [expressions, variableNames])

  const activeExpressions = useMemo(
    () =>
      parsedExpressions.filter((expr) => expr.value.trim() || expr.error),
    [parsedExpressions],
  )

  const assignments = useMemo(
    () => generateAssignments(variableCount, variableNames),
    [variableCount, variableNames],
  )

  const results = useMemo(
    () =>
      assignments.map((row) => {
        const computed = activeExpressions.map((expr) => {
          if (expr.error || !expr.evaluate) return { id: expr.id, error: expr.error }
          try {
            return { id: expr.id, value: expr.evaluate(row) }
          } catch (err) {
            return { id: expr.id, error: err.message }
          }
        })
        return { row, computed }
      }),
    [assignments, activeExpressions],
  )

  // Fungsi untuk download PDF
  const downloadPDF = async () => {
    if (!validateExpressions()) return
    
    const input = document.getElementById('truth-table')
    const canvas = await html2canvas(input, {
      scale: 2,
      backgroundColor: '#0f172a',
      useCORS: true
    })
    
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm'
    })
    
    const imgWidth = 280
    const imgHeight = (canvas.height * imgWidth) / canvas.width
    const margin = 10
    
    pdf.addImage(imgData, 'PNG', margin, margin, imgWidth, imgHeight)
    
    // Tambahkan metadata
    const date = new Date().toLocaleDateString('id-ID')
    pdf.setFontSize(10)
    pdf.setTextColor(150)
    pdf.text(`Dihasilkan pada: ${date}`, margin, margin + imgHeight + 5)
    pdf.text(`Jumlah variabel: ${variableCount}`, margin, margin + imgHeight + 10)
    pdf.text(`Jumlah ekspresi: ${activeExpressions.length}`, margin, margin + imgHeight + 15)
    
    pdf.save(`tabel-kebenaran-${date}.pdf`)
  }

  const addExpression = () => {
    setExpressions((prev) => [...prev, { id: Date.now(), value: '' }])
  }

  const updateExpression = (id, value) => {
    setExpressions((prev) =>
      prev.map((expr) => (expr.id === id ? { ...expr, value } : expr)),
    )
  }

  const removeExpression = (id) => {
    setExpressions((prev) => prev.filter((expr) => expr.id !== id))
  }

  const updateVariableName = (idx, value) => {
    setVariableNames((prev) =>
      prev.map((name, i) => (i === idx ? value.toUpperCase() || name : name)),
    )
  }

  // Validasi otomatis ketika ekspresi berubah
  useEffect(() => {
    if (expressions.some(expr => expr.value.trim())) {
      validateExpressions()
    }
  }, [expressions, variableNames])

  // Generate nomor variabel dinamis
  const getNextVariableName = (index) => {
    if (index < DEFAULT_SYMBOLS.length) {
      return DEFAULT_SYMBOLS[index]
    }
    const base = Math.floor((index - DEFAULT_SYMBOLS.length) / 26)
    const letter = String.fromCharCode(65 + ((index - DEFAULT_SYMBOLS.length) % 26))
    return base > 0 ? `${letter}${base + 1}` : letter
  }

  return (
    <div className="relative min-h-screen bg-transparent overflow-hidden">
      <StarBackground />
      
      {/* Overlay gelap untuk kontras */}
      <div className="fixed inset-0 bg-black/30 z-[-1]" />
      
      {/* Notification Popup */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg backdrop-blur-sm ${
          notification.type === 'error' 
            ? 'bg-red-500/90 text-white border border-red-400/50' 
            : 'bg-green-500/90 text-white border border-green-400/50'
        }`}>
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
            <span className="text-sm font-medium">{notification.message}</span>
          </div>
        </div>
      )}
      
      <main className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 lg:px-6">
        <header className="relative overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-r from-indigo-500/30 via-purple-500/25 to-cyan-500/25 p-6 shadow-2xl shadow-indigo-900/40 backdrop-blur-lg">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.1),_transparent_50%)]" />
          <div className="relative flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-200">
              LOGIKA PROPOSISIONAL
            </p>
            <h1 className="text-4xl font-bold text-white sm:text-5xl">
              Tabel Kebenaran Dinamis
            </h1>
            <p className="max-w-3xl text-base text-slate-200/90">
              Masukkan jumlah kolom input dan ekspresi logika apapun (implikasi,
              biimplikasi, negasi, konjungsi, disjungsi, XOR). Tabel akan dihitung
              otomatis dengan kombinasi {assignments.length} baris.
            </p>
            <div className="flex flex-wrap gap-3 text-sm text-cyan-100">
              <span className="rounded-full border border-cyan-300/50 bg-cyan-500/20 px-4 py-2">
                Operator: !, &, |, ^, -&gt; (implikasi), {'<->'}
              </span>
              <span className="rounded-full border border-purple-300/50 bg-purple-500/20 px-4 py-2">
                Sinonim: ¬ ~ ∧ ∨ ⊕ → ⇔ ↔
              </span>
              <span className="rounded-full border border-white/30 bg-white/10 px-4 py-2">
                Konstanta: T, F
              </span>
            </div>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-[1.1fr_1fr]">
          <div className="rounded-2xl border border-white/20 bg-slate-900/80 p-6 shadow-2xl shadow-black/50 backdrop-blur-lg">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-slate-200/80">Jumlah Variabel</p>
                <h2 className="text-xl font-semibold text-white">
                  {variableCount} kolom input
                </h2>
              </div>
              <div className="flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-4 py-2">
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={variableCount}
                  onChange={(e) => setVariableCount(Number(e.target.value))}
                  className="h-2 w-40 accent-cyan-400"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={variableCount}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(20, Number(e.target.value)))
                    setVariableCount(val || 1)
                  }}
                  className="w-20 rounded-lg border border-white/20 bg-slate-800/70 px-3 py-2 text-center text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
            
            {maxRowsWarning && (
              <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.998-.833-2.732 0L4.342 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <span className="text-sm text-amber-200">
                    Perhatian: {2 ** variableCount} baris akan dihasilkan. Ditampilkan maksimal 1024 baris untuk performa.
                  </span>
                </div>
              </div>
            )}
            
            <div className="mt-6">
              <p className="mb-3 text-sm font-medium text-slate-300">Nama Variabel:</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {variableNames.map((name, idx) => (
                  <label
                    key={idx}
                    className="flex flex-col gap-2 rounded-xl border border-white/20 bg-white/10 p-3 hover:bg-white/15 transition-colors"
                  >
                    <span className="text-xs text-slate-300/70">
                      Variabel {idx + 1}
                    </span>
                    <input
                      value={name}
                      maxLength={3}
                      onChange={(e) => updateVariableName(idx, e.target.value)}
                      className="rounded-lg border border-white/20 bg-slate-800/70 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-white focus:border-cyan-400 focus:outline-none"
                      placeholder={getNextVariableName(idx)}
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/20 bg-slate-900/80 p-6 shadow-2xl shadow-black/50 backdrop-blur-lg">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-slate-200/80">Ekspresi Logika</p>
                <h2 className="text-xl font-semibold text-white">
                  {activeExpressions.length} kolom output
                </h2>
              </div>
              <button
                onClick={addExpression}
                className="rounded-full border border-cyan-300/50 bg-cyan-500/30 px-5 py-2.5 text-sm font-semibold text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-500/40 flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Tambah Ekspresi
              </button>
            </div>
            
            <div className="mt-6 space-y-4">
              {expressions.map((expr, idx) => (
                <div
                  key={expr.id}
                  className="flex flex-col gap-3 rounded-xl border border-white/20 bg-white/10 p-4 hover:bg-white/15 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium uppercase tracking-wide text-slate-300">
                      OUTPUT {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      {expressions.length > 1 && (
                        <button
                          onClick={() => removeExpression(expr.id)}
                          className="rounded-lg border border-rose-400/30 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/30 transition-colors flex items-center gap-1"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    value={expr.value}
                    placeholder="contoh: (P & Q) -> R"
                    onChange={(e) => updateExpression(expr.id, e.target.value)}
                    className="rounded-lg border border-white/20 bg-slate-800/70 px-4 py-3 text-base text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
                  />
                  {parsedExpressions[idx]?.error && (
                    <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                      <svg className="w-4 h-4 text-rose-300 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-xs text-rose-200">
                        {parsedExpressions[idx].error}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            <div className="mt-6 rounded-lg border border-white/20 bg-white/5 p-4">
              <p className="text-sm text-slate-300/90">
                <span className="font-semibold text-cyan-300">Gunakan operator:</span> ! (NOT), & (AND), | (OR), ^ (XOR), -&gt; (implikasi),
                {'<->'} (biimplikasi). Kurung tetap berlaku.
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Contoh: P -&gt; Q, (P &amp; Q) | R, !(P ^ Q), P {'<->'} (Q -&gt; R)
              </p>
            </div>
          </div>
        </section>

        <section 
          id="truth-table"
          className="rounded-2xl border border-white/20 bg-slate-900/80 p-6 shadow-2xl shadow-black/50 backdrop-blur-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-white">Tabel Kebenaran</h3>
              <p className="mt-1 text-sm text-slate-300">
                {assignments.length} baris · {variableCount} input · {activeExpressions.length} output
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2">
                <span className="text-sm text-slate-300">
                  Kombinasi: 2<sup>{variableCount}</sup> = {2 ** variableCount}
                </span>
              </div>
              <button
                onClick={downloadPDF}
                className="rounded-full border border-emerald-300/50 bg-emerald-500/30 px-5 py-2.5 text-sm font-semibold text-emerald-100 transition hover:border-emerald-200 hover:bg-emerald-500/40 flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Download PDF
              </button>
            </div>
          </div>
          
          <div className="mt-6 overflow-auto rounded-xl border border-white/20 bg-white/5 max-h-[500px]">
            <table className="min-w-full divide-y divide-white/10 text-sm text-white">
              <thead className="bg-slate-800/70 sticky top-0">
                <tr>
                  {variableNames.map((name) => (
                    <th
                      key={name}
                      className="px-4 py-3 text-left font-semibold uppercase tracking-wide text-cyan-100 border-r border-white/10"
                    >
                      {name}
                    </th>
                  ))}
                  {activeExpressions.map((expr) => (
                    <th
                      key={expr.id}
                      className="px-4 py-3 text-left font-semibold text-emerald-100 border-r border-white/10 last:border-r-0"
                    >
                      <div className="max-w-[200px] truncate" title={expr.value}>
                        {expr.value || 'Output'}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {results.map(({ row, computed }, idx) => (
                  <tr
                    key={idx}
                    className={idx % 2 === 0 ? 'bg-white/5 hover:bg-white/10' : 'bg-white/0 hover:bg-white/5 transition-colors'}
                  >
                    {variableNames.map((name) => (
                      <td key={name} className="px-4 py-3 font-semibold text-cyan-100 border-r border-white/10">
                        {formatBoolean(row[name])}
                      </td>
                    ))}
                    {computed.map((cell) => (
                      <td
                        key={cell.id}
                        className={`px-4 py-3 font-semibold border-r border-white/10 last:border-r-0 ${
                          cell.error
                            ? 'text-rose-200'
                            : cell.value
                              ? 'text-emerald-200'
                              : 'text-slate-200'
                        }`}
                      >
                        {cell.error ? 'Err' : formatBoolean(cell.value)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="mt-4 flex justify-between items-center text-xs text-slate-400">
            <div>
              {maxRowsWarning && (
                <span className="text-amber-300">
                  * Ditampilkan 1024 dari {2 ** variableCount} baris
                </span>
              )}
            </div>
            <div className="flex items-center gap-4">
              <span>Baris: {results.length}</span>
              <span>Kolom: {variableCount + activeExpressions.length}</span>
              <span>Total Sel: {results.length * (variableCount + activeExpressions.length)}</span>
            </div>
          </div>
        </section>
        
        <footer className="rounded-2xl border border-white/20 bg-slate-900/80 p-6 text-center text-sm text-slate-400">
          <p>Tabel Kebenaran Dinamis © {new Date().getFullYear()} - Logika Proposisional</p>
          <p className="mt-1">© Created by: Dio Prasetyo - 2025</p>
        </footer>
      </main>
    </div>
  )
}

export default App