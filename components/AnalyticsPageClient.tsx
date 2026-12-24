'use client'

import BrandLoader from '@/components/BrandLoader'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import {
  calculateTotalSummary,
  calculateMonthlySummary,
  calculateCategorySummary,
  calculateSubcategorySummary,
  calculateMedianMonthlyBenefit,
  compareMultipleCases,
  deleteTransaction,
  getTransaction,
  getTransactionWithRelations,
  applyUserFilterToTransactions,
  type AnalyticsFilters,
  type MonthlySummary,
  type CategorySummary,
  type SubcategorySummary,
  type TransactionWithRelations,
  type ComparatorCase,
  type MultiCaseComparison,
} from '@/lib/transactions'
import type { FamilyMember } from '@/lib/family'
import type { Category, Tag } from '@/types/transactions'
import { getSubcategoriesByCategory } from '@/lib/categories'
import { formatCurrency, formatDate } from '@/lib/format'
import Link from 'next/link'
import EditTransactionModal from './EditTransactionModal'
import HelpTooltip from './HelpTooltip'
import BudgetAnalyticsTab from './budget-analytics/BudgetAnalyticsTab'
import LocalModeBanner from './LocalModeBanner'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

interface AnalyticsPageClientProps {
  idFamily: string
  idUser: string
  familyMembers: FamilyMember[]
  categories: Category[]
  tags: Tag[]
  initialSection?: ActiveSection
}

// Colores pastel de la home page
const colorsArray = [
  '#90EBD6', // brand primary
  '#A8D5E2', // pastel blue
  '#FFD3A5', // pastel orange
  '#C7CEEA', // pastel purple
  '#d9ead3', // pastel green
  '#FFB6C1', // light pink
  '#DDA0DD', // plum
  '#f18a8a', // pastel red
]

// Colores para ingresos/gastos/beneficios usando paleta pastel
const incomeColor = '#A8D5E2' // pastel blue
const expenseColor = '#f18a8a' // pastel red
const benefitColor = '#6EE7B7' // verde pastel mas suave

const colors = {
  income: incomeColor,
  expense: expenseColor,
  benefit: benefitColor,
  background: '#f8fafc',
  card: '#ffffff',
  text: {
    primary: '#1f2937',
    secondary: '#6b7280',
    muted: '#9ca3af',
  },
  active: '#90EBD6',
  activeText: '#0d9488',
  border: '#e5e7eb',
}

// Skeleton Loader
function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-pulse">
      <div className="h-4 bg-gray-200 rounded w-1/3 mb-4"></div>
      <div className="h-8 bg-gray-200 rounded w-2/3"></div>
    </div>
  )
}

type ChartViewType = 'income-expense-benefit' | 'categories' | 'subcategories'
type ActiveSection = 'general' | 'details' | 'comparator' | 'budgets'

export default function AnalyticsPageClient({
  idFamily,
  idUser,
  familyMembers,
  categories: initialCategories,
  tags: initialTags,
  initialSection,
}: AnalyticsPageClientProps) {
  // Estados principales
  const [loading, setLoading] = useState(true)
  const [activeSection, setActiveSection] = useState<ActiveSection>(initialSection ?? 'general')
  const [chartViewType, setChartViewType] = useState<ChartViewType>('income-expense-benefit')
  const [benefitChartMode, setBenefitChartMode] = useState<'bar' | 'line'>('bar')

  // Filtros
  const [filtersVisible, setFiltersVisible] = useState(false)
  const [filters, setFilters] = useState<AnalyticsFilters>({
    idFamily,
    idUsers: [idUser], // Por defecto, filtrar por el usuario actual
    idCategories: null,
    idSubcategories: null,
    idTags: null,
    monthsDeclared: null,
    dateFrom: null,
    dateTo: null,
    startMonth: null,
    endMonth: null,
  })

  // Datos - cargar todos al inicio
  const [allTransactionsRaw, setAllTransactionsRaw] = useState<TransactionWithRelations[]>([])
  const [allTransactions, setAllTransactions] = useState<TransactionWithRelations[]>([])
  const [totalSummary, setTotalSummary] = useState({ income: 0, expense: 0, benefit: 0 })
  const [medianMonthlyBenefit, setMedianMonthlyBenefit] = useState(0)
  const [monthlySummary, setMonthlySummary] = useState<MonthlySummary[]>([])
  const [categorySummary, setCategorySummary] = useState<CategorySummary[]>([])
  const [subcategorySummary, setSubcategorySummary] = useState<SubcategorySummary[]>([])

  // Sección Detalle
  const [detailsTransactions, setDetailsTransactions] = useState<TransactionWithRelations[]>([])
  const [detailsPage, setDetailsPage] = useState(1)
  const [detailsPageSize, setDetailsPageSize] = useState(10)
  const [detailsCategoryFilter, setDetailsCategoryFilter] = useState<string>('')
  const [detailsSubcategoryFilter, setDetailsSubcategoryFilter] = useState<string>('')
  const [detailsTransactionTypeFilter, setDetailsTransactionTypeFilter] = useState<{ income: boolean; expense: boolean }>({ income: true, expense: true })
  const [detailsSharingFilter, setDetailsSharingFilter] = useState<'all' | 'solo' | 'shared'>('all')
  const [detailsSearch, setDetailsSearch] = useState('')
  const [editingTransaction, setEditingTransaction] = useState<TransactionWithRelations | null>(null)
  
  // Tooltip activo para móvil
  const [activeTooltip, setActiveTooltip] = useState<{ x: number; y: number; data: any; type: 'category' | 'subcategory' } | null>(null)

  // Sección Comparador
  const [comparatorCases, setComparatorCases] = useState<ComparatorCase[]>([])
  const [comparisonResult, setComparisonResult] = useState<MultiCaseComparison | null>(null)

  // Obtener meses disponibles
  const getAvailableMonths = (): Array<{ value: string; label: string }> => {
    const months = new Set<string>()
    allTransactions.forEach(t => {
      if (t.ds_month_declared) {
        months.add(t.ds_month_declared)
      }
    })
    return Array.from(months)
      .sort()
      .reverse()
      .map(m => {
        const [year, month] = m.split('-')
        const date = new Date(parseInt(year), parseInt(month) - 1)
        return {
          value: m,
          label: date.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' }),
        }
      })
  }

  const availableMonths = getAvailableMonths()

  // Cargar todos los datos al inicio (sin filtros)
  const loadAllData = useCallback(async () => {
    try {
      const filtersToUse: AnalyticsFilters = {
        idFamily,
        idUsers: null,
        idCategories: null,
        idSubcategories: null,
        idTags: null,
        monthsDeclared: null,
        dateFrom: null,
        dateTo: null,
        startMonth: null,
        endMonth: null,
      }
      
      // La API devuelve como máximo 1000 filas por llamada, así que se pagina
      const pageSize = 500
      const collected = new Map<string, TransactionWithRelations>()
      let offset = 0
      while (true) {
        const response = await fetch('/api/analytics/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...filtersToUse, limit: pageSize, offset }),
        })
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error || 'Error al cargar transacciones')
        }
        const page = (data.transactions || []) as TransactionWithRelations[]
        page.forEach((transaction) => collected.set(transaction.id_transaction, transaction))
        if (page.length < pageSize) break
        offset += pageSize
      }
      setAllTransactionsRaw(Array.from(collected.values()))
    } catch (err) {
      console.error('Error al cargar datos:', err)
    } finally {
      setLoading(false)
    }
  }, [idFamily])

  // Tras editar se relee de la base de datos solo ese movimiento, sin volver a descargar todo el histórico
  const refreshTransaction = async (idTransaction: string) => {
    try {
      const fresh = await getTransactionWithRelations(supabase, idTransaction)
      // Sin personas la lectura ha llegado incompleta: mejor recargar todo que enseñar algo a medias
      if (!fresh?.users?.length) throw new Error('La transacción no se ha podido leer entera')
      const names = new Map(familyMembers.map((member) => [member.id_user, member.ds_user]))
      const users = fresh.users?.map((user) => ({ ...user, ds_user: user.ds_user ?? names.get(user.id_user) ?? null }))
      setAllTransactionsRaw((prev) =>
        prev
          .map((item) => (item.id_transaction === idTransaction ? { ...item, ...fresh, users } : item))
          // Mismo orden que la API: lo más reciente primero
          .sort((a, b) => b.dt_date.localeCompare(a.dt_date) || a.id_transaction.localeCompare(b.id_transaction))
      )
    } catch (err) {
      console.error('No se pudo releer la transacción editada, se recarga todo:', err)
      await loadAllData()
    }
  }

  // Aplicar filtros en el frontend
  const applyFilters = useCallback(() => {
    let filtered = [...allTransactionsRaw]
    let filteredForDetails = [...allTransactionsRaw] // Mantener originales para detalle

    // Filtros de usuarios
    if (filters.idUsers && filters.idUsers.length > 0) {
      // Para cálculos: recalcular ft_amount basándose en ft_amount_user
      filtered = applyUserFilterToTransactions(filtered, filters.idUsers)
      
      // Para detalle: solo filtrar transacciones que contengan al usuario, pero mantener ft_amount original
      filteredForDetails = filteredForDetails.filter(t => {
        if (!t.users || t.users.length === 0) return false
        return t.users.some(u => filters.idUsers!.includes(u.id_user))
      })
    } else {
      // Si no hay usuarios filtrados, recalcular sumando todos los ft_amount_user
      filtered = applyUserFilterToTransactions(filtered, null)
    }

    // Filtros de categorías
    if (filters.idCategories && filters.idCategories.length > 0) {
      filtered = filtered.filter(t => t.id_category && filters.idCategories!.includes(t.id_category))
      filteredForDetails = filteredForDetails.filter(t => t.id_category && filters.idCategories!.includes(t.id_category))
    }

    // Filtros de subcategorías
    if (filters.idSubcategories && filters.idSubcategories.length > 0) {
      filtered = filtered.filter(t => t.id_subcategory && filters.idSubcategories!.includes(t.id_subcategory))
      filteredForDetails = filteredForDetails.filter(t => t.id_subcategory && filters.idSubcategories!.includes(t.id_subcategory))
    }

    // Filtros de tags
    if (filters.idTags && filters.idTags.length > 0) {
      filtered = filtered.filter(t => {
        if (!t.tag) return false
        return filters.idTags!.includes(t.tag.id_tag)
      })
      filteredForDetails = filteredForDetails.filter(t => {
        if (!t.tag) return false
        return filters.idTags!.includes(t.tag.id_tag)
      })
    }

    // Filtros de meses declarados
    if (filters.monthsDeclared && filters.monthsDeclared.length > 0) {
      filtered = filtered.filter(t => t.ds_month_declared && filters.monthsDeclared!.includes(t.ds_month_declared))
      filteredForDetails = filteredForDetails.filter(t => t.ds_month_declared && filters.monthsDeclared!.includes(t.ds_month_declared))
    }

    // Filtros de fecha
    if (filters.dateFrom) {
      filtered = filtered.filter(t => t.dt_date >= filters.dateFrom!)
      filteredForDetails = filteredForDetails.filter(t => t.dt_date >= filters.dateFrom!)
    }
    if (filters.dateTo) {
      filtered = filtered.filter(t => t.dt_date <= filters.dateTo!)
      filteredForDetails = filteredForDetails.filter(t => t.dt_date <= filters.dateTo!)
    }

    // Filtros de mes declarado desde/hasta
    if (filters.startMonth) {
      filtered = filtered.filter(t => {
        if (!t.ds_month_declared) return false
        return t.ds_month_declared >= filters.startMonth!
      })
      filteredForDetails = filteredForDetails.filter(t => {
        if (!t.ds_month_declared) return false
        return t.ds_month_declared >= filters.startMonth!
      })
    }
    if (filters.endMonth) {
      filtered = filtered.filter(t => {
        if (!t.ds_month_declared) return false
        return t.ds_month_declared <= filters.endMonth!
      })
      filteredForDetails = filteredForDetails.filter(t => {
        if (!t.ds_month_declared) return false
        return t.ds_month_declared <= filters.endMonth!
      })
    }

    setAllTransactions(filtered)

    // Calcular resúmenes
    const totals = calculateTotalSummary(filtered)
    const monthly = calculateMonthlySummary(filtered)
    const median = calculateMedianMonthlyBenefit(filtered)
    const categories = calculateCategorySummary(filtered)
    const subcategories = calculateSubcategorySummary(filtered)

    setTotalSummary(totals)
    setMonthlySummary(monthly)
    setMedianMonthlyBenefit(median)
    setCategorySummary(categories)
    setSubcategorySummary(subcategories)

    // Para sección Detalle - usar transacciones originales (sin recalcular ft_amount)
    setDetailsTransactions(filteredForDetails)
    setDetailsPage(1)
  }, [allTransactionsRaw, filters])

  // Cargar datos iniciales
  useEffect(() => {
    loadAllData()
  }, [loadAllData])

  // Aplicar filtros cuando cambian
  useEffect(() => {
    if (allTransactionsRaw.length > 0 && activeSection !== 'comparator') {
      applyFilters()
    }
  }, [allTransactionsRaw, filters, activeSection, applyFilters])

  // Cargar comparador (usa datos ya cargados)
  const loadComparator = useCallback(() => {
    if (comparatorCases.length < 2) {
      setComparisonResult(null)
      return
    }

    try {
      // Aplicar filtros globales (fecha desde/hasta, mes declarado desde/hasta) a los datos ya cargados
      let filteredForComparator = [...allTransactionsRaw]

      if (filters.dateFrom) {
        filteredForComparator = filteredForComparator.filter(t => t.dt_date >= filters.dateFrom!)
      }
      if (filters.dateTo) {
        filteredForComparator = filteredForComparator.filter(t => t.dt_date <= filters.dateTo!)
      }
      if (filters.startMonth) {
        filteredForComparator = filteredForComparator.filter(t => {
          if (!t.ds_month_declared) return false
          return t.ds_month_declared >= filters.startMonth!
        })
      }
      if (filters.endMonth) {
        filteredForComparator = filteredForComparator.filter(t => {
          if (!t.ds_month_declared) return false
          return t.ds_month_declared <= filters.endMonth!
        })
      }

      const result = compareMultipleCases(filteredForComparator, comparatorCases, {
        dateFrom: filters.dateFrom || null,
        dateTo: filters.dateTo || null,
        startMonth: filters.startMonth || null,
        endMonth: filters.endMonth || null,
      })

      setComparisonResult(result)
    } catch (err) {
      console.error('Error al cargar comparador:', err)
    }
  }, [allTransactionsRaw, comparatorCases, filters.dateFrom, filters.dateTo, filters.startMonth, filters.endMonth])

  // Ya no necesitamos este useEffect, los filtros se aplican automáticamente

  useEffect(() => {
    if (activeSection === 'comparator' && allTransactionsRaw.length > 0) {
      loadComparator()
    }
  }, [activeSection, allTransactionsRaw, loadComparator])

  // Preparar datos para gráfico de barras temporal
  const getBarChartData = () => {
    if (chartViewType === 'income-expense-benefit') {
      return monthlySummary.map(m => {
        const values = [
          { key: 'benefit', value: Math.abs(m.benefit), color: benefitColor },
          { key: 'expense', value: m.expense, color: expenseColor },
          { key: 'income', value: m.income, color: incomeColor },
        ].sort((a, b) => a.value - b.value)

        const segment1 = values[0]?.value || 0
        const segment2 = values[1]?.value ? Math.max(values[1].value - values[0].value, 0) : 0
        const segment3 = values[2]?.value ? Math.max(values[2].value - values[1].value, 0) : 0

        return {
          month: m.monthDisplay,
          monthValue: m.month,
          segment1,
          segment2,
          segment3,
          segment1Color: values[0]?.color || benefitColor,
          segment2Color: values[1]?.color || expenseColor,
          segment3Color: values[2]?.color || incomeColor,
          income: m.income,
          expense: m.expense,
          benefit: m.benefit,
          // Valores reales para tooltip
          incomeReal: m.income,
          expenseReal: m.expense,
          benefitReal: m.benefit,
        }
      })
    } else if (chartViewType === 'categories') {
      // Agrupar por mes y categoría
      const monthlyCategoryData: Record<string, Record<string, number>> = {}
      monthlySummary.forEach(m => {
        monthlyCategoryData[m.month] = {}
      })

      // Calcular totales por mes y categoría
      allTransactions
        .filter(t => t.transactionType === 'Expense' && t.category)
        .forEach(t => {
          const month = t.ds_month_declared || t.dt_date.substring(0, 7)
          const catName = t.category!.ds_category
          if (monthlyCategoryData[month]) {
            monthlyCategoryData[month][catName] = (monthlyCategoryData[month][catName] || 0) + (t.ft_amount || 0)
          }
        })

      // Top 10 categorías globales
      const topCategories = categorySummary.slice(0, 10).map(c => c.ds_category)
      const otherCategories = categorySummary.slice(10).map(c => c.ds_category)

      return monthlySummary.map(m => {
        const categoryValues = monthlyCategoryData[m.month] || {}
        const values = Object.values(categoryValues)
        const maxValue = values.length > 0 ? Math.max(...values) : 0
        const total = values.reduce((sum, v) => sum + v, 0)
        const scale = total > 0 ? maxValue / total : 1

        const result: any = {
          month: m.monthDisplay,
          monthValue: m.month,
          maxValue,
        }

        // Top 10 categorías
        topCategories.forEach(catName => {
          const value = categoryValues[catName] || 0
          result[catName] = value * scale
          result[`${catName}_real`] = value
        })

        // Resto en "Otros"
        const otherTotal = otherCategories.reduce((sum, catName) => {
          return sum + (categoryValues[catName] || 0)
        }, 0)
        if (otherTotal > 0) {
          result['Otros'] = otherTotal * scale
          result['Otros_real'] = otherTotal
        }

        return result
      })
    } else {
      // Subcategorías
      const monthlySubcategoryData: Record<string, Record<string, number>> = {}
      monthlySummary.forEach(m => {
        monthlySubcategoryData[m.month] = {}
      })

      // Calcular totales por mes y subcategoría
      allTransactions
        .filter(t => t.transactionType === 'Expense' && t.subcategory)
        .forEach(t => {
          const month = t.ds_month_declared || t.dt_date.substring(0, 7)
          const subcatName = t.subcategory!.ds_subcategory
          if (monthlySubcategoryData[month]) {
            monthlySubcategoryData[month][subcatName] = (monthlySubcategoryData[month][subcatName] || 0) + (t.ft_amount || 0)
          }
        })

      // Top 10 subcategorías globales
      const topSubcategories = subcategorySummary.slice(0, 10).map(s => s.ds_subcategory)
      const otherSubcategories = subcategorySummary.slice(10).map(s => s.ds_subcategory)

      return monthlySummary.map(m => {
        const subcategoryValues = monthlySubcategoryData[m.month] || {}
        const values = Object.values(subcategoryValues)
        const maxValue = values.length > 0 ? Math.max(...values) : 0
        const total = values.reduce((sum, v) => sum + v, 0)
        const scale = total > 0 ? maxValue / total : 1

        const result: any = {
          month: m.monthDisplay,
          monthValue: m.month,
          maxValue,
        }

        // Top 10 subcategorías
        topSubcategories.forEach(subcatName => {
          const value = subcategoryValues[subcatName] || 0
          result[subcatName] = value * scale
          result[`${subcatName}_real`] = value
        })

        // Resto en "Otros"
        const otherTotal = otherSubcategories.reduce((sum, subcatName) => {
          return sum + (subcategoryValues[subcatName] || 0)
        }, 0)
        if (otherTotal > 0) {
          result['Otros'] = otherTotal * scale
          result['Otros_real'] = otherTotal
        }

        return result
      })
    }
  }

  // Preparar datos para pie charts (máximo 10, resto en "Otros")
  const getPieChartData = (data: CategorySummary[] | SubcategorySummary[], maxItems: number = 10) => {
    const top = data.slice(0, maxItems)
    const others = data.slice(maxItems)
    const othersTotal = others.reduce((sum, item) => sum + item.total, 0)

    const result = top.map((item: CategorySummary | SubcategorySummary) => {
      // Si tiene id_subcategory, es SubcategorySummary y usamos ds_subcategory
      // Si no, es CategorySummary y usamos ds_category
      const name = 'id_subcategory' in item ? (item as SubcategorySummary).ds_subcategory : (item as CategorySummary).ds_category
      return {
        name,
        value: item.total,
        percentage: item.percentage,
      }
    })

    if (othersTotal > 0) {
      const total = data.reduce((sum, item) => sum + item.total, 0)
      result.push({
        name: 'Otros',
        value: othersTotal,
        percentage: total > 0 ? (othersTotal / total) * 100 : 0,
      })
    }

    return result
  }

  // Filtrar transacciones para sección Detalle
  const getFilteredDetailsTransactions = () => {
    const searchTerms = normalizeSearch(detailsSearch).split(' ').filter(Boolean)
    return detailsTransactions.filter(t => {
      // Filtro de tipo (puede estar ambos seleccionados o solo uno)
      if (t.transactionType === 'Income' && !detailsTransactionTypeFilter.income) {
        return false
      }
      if (t.transactionType === 'Expense' && !detailsTransactionTypeFilter.expense) {
        return false
      }
      if (detailsCategoryFilter && t.id_category !== detailsCategoryFilter) {
        return false
      }
      if (detailsSubcategoryFilter && t.id_subcategory !== detailsSubcategoryFilter) {
        return false
      }
      // Búsqueda de texto: comentario, tag, vertical, subvertical, fecha e importe
      if (searchTerms.length > 0) {
        const haystack = transactionSearchText(t)
        if (!searchTerms.every(term => haystack.includes(term))) return false
      }
      // Filtro de compartición
      if (detailsSharingFilter === 'solo') {
        const userCount = t.users?.length ?? 0
        if (userCount > 1) return false
      }
      if (detailsSharingFilter === 'shared') {
        const userCount = t.users?.length ?? 0
        if (userCount <= 1) return false
      }
      return true
    })
  }

  // Borrar transacción
  const handleDeleteTransaction = async (idTransaction: string) => {
    if (!confirm('¿Estás seguro de que quieres borrar esta transacción?\n\nEsta acción es irreversible.')) {
      return
    }

    try {
      await deleteTransaction(supabase, idTransaction)
      // Se comprueba que ya no está en la base de datos antes de quitarla de la lista
      if (await getTransaction(supabase, idTransaction)) throw new Error('La transacción sigue existiendo')
      setAllTransactionsRaw((prev) => prev.filter((item) => item.id_transaction !== idTransaction))
    } catch (err) {
      console.error('Error al borrar transacción:', err)
      alert('Error al borrar la transacción. Por favor, inténtalo de nuevo.')
    }
  }

  // Añadir casuística al comparador
  const addComparatorCase = () => {
    const newCase: ComparatorCase = {
      id: `case-${Date.now()}`,
      monthDeclared: null,
      idCategory: null,
      idSubcategory: null,
      idTag: null,
      label: `Caso ${String.fromCharCode(65 + comparatorCases.length)}`,
    }
    setComparatorCases([...comparatorCases, newCase])
  }

  // Eliminar casuística del comparador
  const removeComparatorCase = (id: string) => {
    setComparatorCases(comparatorCases.filter(c => c.id !== id))
  }

  // Actualizar casuística del comparador
  const updateComparatorCase = (id: string, updates: Partial<ComparatorCase>) => {
    setComparatorCases(comparatorCases.map(c => c.id === id ? { ...c, ...updates } : c))
  }

  // Validar casuística (al menos un campo debe estar relleno)
  const isValidCase = (case_: ComparatorCase): boolean => {
    return !!(case_.monthDeclared || case_.idCategory || case_.idSubcategory || case_.idTag || (case_.idUsers && case_.idUsers.length > 0))
  }

  if (loading && activeSection !== 'comparator') {
    return <BrandLoader theme="finance" />
  }

  const barChartData = getBarChartData()
  const categoryPieData = getPieChartData(categorySummary)
  const subcategoryPieData = getPieChartData(subcategorySummary, 10)
  const filteredDetails = getFilteredDetailsTransactions()

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LocalModeBanner />

        {/* Header */}
        <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            {/* Botón volver en móvil */}
            <Link
              href="/"
              className="lg:hidden text-gray-600 hover:text-gray-900 transition-colors touch-manipulation p-2 -ml-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
              </svg>
            </Link>
          <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 mb-1">
              Analítica
            </h1>
            <p className="text-sm sm:text-base text-gray-500">
              Baja al máximo detalle.
            </p>
          </div>
          </div>
          <div className="flex items-center gap-2">
          <Link
            href={`/places?family=${idFamily}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 touch-manipulation"
          >
            📍 Mapa de gastos
          </Link>
          {/* Botón volver en desktop */}
          <Link
            href="/"
            className="hidden lg:flex text-sm font-medium items-center gap-2 px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors touch-manipulation min-h-[44px]"
            style={{ color: colors.active }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
            Volver
          </Link>
          </div>
        </div>

        {/* KPIs Globales */}
        {activeSection !== 'budgets' && (
        <div className="grid grid-cols-3 sm:grid-cols-3 gap-2 sm:gap-4 md:gap-6 mb-6 sm:mb-8">
          <div className="bg-gray-50 rounded-2xl shadow-sm border border-gray-100 relative p-2 sm:p-5 md:p-6">
            <div className="mb-1 sm:mb-2 min-h-[24px] sm:min-h-0">
              <h3 className="text-[8px] sm:text-[10px] md:text-xs font-bold text-gray-600 uppercase tracking-wider leading-tight">Ingresos Totales</h3>
            </div>
            <p className="text-sm sm:text-2xl md:text-3xl lg:text-4xl font-extrabold mb-1" style={{ color: colors.income }}>
              {formatCurrency(totalSummary.income)}
            </p>
          </div>

          <div className="bg-gray-50 rounded-2xl shadow-sm border border-gray-100 relative p-2 sm:p-5 md:p-6">
            <div className="mb-1 sm:mb-2 min-h-[24px] sm:min-h-0">
              <h3 className="text-[8px] sm:text-[10px] md:text-xs font-bold text-gray-600 uppercase tracking-wider leading-tight">Beneficios Totales</h3>
            </div>
            <p className={`text-sm sm:text-2xl md:text-3xl lg:text-4xl font-extrabold mb-1 ${totalSummary.benefit >= 0 ? 'text-[#14B8A6]' : 'text-[#f18a8a]'}`}>
              {formatCurrency(totalSummary.benefit)}
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 sm:p-5 md:p-6">
            <div className="mb-1 sm:mb-2 min-h-[24px] sm:min-h-0">
              <h3 className="text-[8px] sm:text-[10px] md:text-xs font-bold text-gray-600 uppercase tracking-wider leading-tight">Beneficio Medio Mensual</h3>
            </div>
            <p className={`text-sm sm:text-2xl md:text-3xl lg:text-4xl font-extrabold mb-1 ${medianMonthlyBenefit >= 0 ? 'text-[#14B8A6]' : 'text-[#f18a8a]'}`}>
              {formatCurrency(medianMonthlyBenefit)}
            </p>
          </div>
        </div>
        )}

        {/* Filtros */}
        {((activeSection !== 'comparator' && activeSection !== 'budgets') || filters.dateFrom || filters.dateTo || filters.startMonth || filters.endMonth) && (
          <>
            {/* Desktop: Filtros visibles */}
            <div className="hidden lg:block mb-6">
              <FiltersPanel
                filters={filters}
                setFilters={setFilters}
                familyMembers={familyMembers}
                categories={initialCategories}
                tags={initialTags}
                availableMonths={availableMonths}
                activeSection={activeSection}
              />
              </div>

            {/* Mobile: Filtros desplegables */}
            <div className="lg:hidden mb-6">
              <button
                onClick={() => setFiltersVisible(!filtersVisible)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white shadow-sm border border-gray-200 hover:bg-gray-50 transition-all touch-manipulation min-h-[44px]"
              >
                <span className="text-lg">🔍</span>
                <span className="text-sm font-medium text-gray-700">Filtros</span>
                {(filters.idUsers?.length || filters.idCategories?.length || filters.idSubcategories?.length || filters.idTags?.length || filters.monthsDeclared?.length) && (
                  <span className="w-2 h-2 rounded-full bg-gray-600"></span>
                )}
              </button>
              {filtersVisible && (
                <div className="mt-4 bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
                  <FiltersPanel
                    filters={filters}
                    setFilters={setFilters}
                    familyMembers={familyMembers}
                    categories={initialCategories}
                    tags={initialTags}
                    availableMonths={availableMonths}
                    activeSection={activeSection}
                  />
              </div>
              )}
              </div>
          </>
        )}

        {/* Tabs de Secciones */}
        <div className="mb-6">
          <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/70">
                <button
              onClick={() => setActiveSection('general')}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeSection === 'general'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              General
                </button>
                <button
              onClick={() => setActiveSection('details')}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeSection === 'details'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              Detalle
                </button>
                <button
              onClick={() => setActiveSection('comparator')}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeSection === 'comparator'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
                >
                  Comparador
                </button>
                <button
              onClick={() => setActiveSection('budgets')}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeSection === 'budgets'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
                >
                  Presupuestos
                </button>
          </div>
        </div>

        {/* Sección General */}
        {activeSection === 'general' && (
          <div className="space-y-6">
            {/* Selector de tipo de gráfico */}
            <div className="flex gap-1 sm:gap-2">
                <button
                onClick={() => setChartViewType('income-expense-benefit')}
                className={`flex-1 px-1 sm:px-4 py-1.5 sm:py-3 rounded-lg sm:rounded-xl border-2 transition-all text-[10px] sm:text-sm ${
                  chartViewType === 'income-expense-benefit'
                    ? 'border-[#90EBD6] bg-[#90EBD6]/10 text-[#0d9488] font-semibold'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                Beneficios
                </button>
                <button
                onClick={() => setChartViewType('categories')}
                className={`flex-1 px-1 sm:px-4 py-1.5 sm:py-3 rounded-lg sm:rounded-xl border-2 transition-all text-[10px] sm:text-sm ${
                  chartViewType === 'categories'
                    ? 'border-[#90EBD6] bg-[#90EBD6]/10 text-[#0d9488] font-semibold'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                Categorías
                </button>
              <button
                onClick={() => setChartViewType('subcategories')}
                className={`flex-1 px-1 sm:px-4 py-1.5 sm:py-3 rounded-lg sm:rounded-xl border-2 transition-all text-[10px] sm:text-sm ${
                  chartViewType === 'subcategories'
                    ? 'border-[#90EBD6] bg-[#90EBD6]/10 text-[#0d9488] font-semibold'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                Subcategorías
              </button>
            </div>

            {/* Gráfico temporal */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-xl font-bold text-gray-900">Evolución Temporal</h2>
                {chartViewType === 'income-expense-benefit' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setBenefitChartMode('bar')}
                      className={`h-7 w-7 rounded-full text-sm transition-colors ${
                        benefitChartMode === 'bar'
                          ? 'bg-[#90EBD6]/20 text-[#0d9488]'
                          : 'bg-gray-100 text-gray-500 hover:text-gray-700'
                      }`}
                      aria-label="Ver barras"
                      title="Ver barras"
                    >
                      📊
                    </button>
                    <button
                      onClick={() => setBenefitChartMode('line')}
                      className={`h-7 w-7 rounded-full text-sm transition-colors ${
                        benefitChartMode === 'line'
                          ? 'bg-[#90EBD6]/20 text-[#0d9488]'
                          : 'bg-gray-100 text-gray-500 hover:text-gray-700'
                      }`}
                      aria-label="Ver líneas"
                      title="Ver líneas"
                    >
                      📈
                    </button>
                  </div>
                )}
              </div>
              {barChartData.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-sm text-gray-500">No hay datos para mostrar</p>
                </div>
              ) : (
                <div className="mt-2">
                  <ResponsiveContainer width="100%" height={320}>
                    {chartViewType === 'income-expense-benefit' && benefitChartMode === 'line' ? (
                      <LineChart data={barChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: colors.text.secondary }} />
                        <YAxis tick={{ fontSize: 12, fill: colors.text.secondary }} />
                        <Tooltip
                          wrapperStyle={{ zIndex: 9999 }}
                          contentStyle={{ backgroundColor: '#ffffff', border: '2px solid #d1d5db', borderRadius: '0.5rem', padding: '12px', opacity: 1, zIndex: 9999 }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload
                              return (
                                <div className="bg-white rounded-lg shadow-xl border-2 border-gray-300 p-3" style={{ opacity: 1, backgroundColor: '#ffffff' }}>
                                  <p className="text-sm font-semibold mb-2">{data.month}</p>
                                  <p className="text-xs text-gray-600 mb-1">
                                    Ingresos: <span className="font-bold">{formatCurrency(data.incomeReal)}</span>
                                  </p>
                                  <p className="text-xs text-gray-600 mb-1">
                                    Gastos: <span className="font-bold">{formatCurrency(data.expenseReal)}</span>
                                  </p>
                                  <p className="text-xs text-gray-600">
                                    Beneficio: <span className="font-bold">{formatCurrency(data.benefitReal)}</span>
                                  </p>
                                </div>
                              )
                            }
                            return null
                          }}
                        />
                        <Line type="linear" dataKey="expense" stroke={expenseColor} name="Gastos" dot={{ r: 4 }} activeDot={{ r: 5 }} strokeWidth={2} />
                        <Line type="linear" dataKey="income" stroke={incomeColor} name="Ingresos" dot={{ r: 4 }} activeDot={{ r: 5 }} strokeWidth={2} />
                        <Line type="linear" dataKey="benefit" stroke={benefitColor} name="Beneficio" dot={{ r: 4 }} activeDot={{ r: 5 }} strokeWidth={2} />
                      </LineChart>
                    ) : (
                      <BarChart data={barChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: colors.text.secondary }} />
                        <YAxis tick={{ fontSize: 12, fill: colors.text.secondary }} />
                        <Tooltip 
                          wrapperStyle={{ zIndex: 9999 }}
                          contentStyle={{ backgroundColor: '#ffffff', border: '2px solid #d1d5db', borderRadius: '0.5rem', padding: '12px', opacity: 1, zIndex: 9999 }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload
                              return (
                                <div className="bg-white rounded-lg shadow-xl border-2 border-gray-300 p-3" style={{ opacity: 1, backgroundColor: '#ffffff' }}>
                                  <p className="text-sm font-semibold mb-2">{data.month}</p>
                                  {chartViewType === 'income-expense-benefit' ? (
                                    <>
                                      <p className="text-xs text-gray-600 mb-1">
                                        Ingresos: <span className="font-bold">{formatCurrency(data.incomeReal)}</span>
                                      </p>
                                      <p className="text-xs text-gray-600 mb-1">
                                        Gastos: <span className="font-bold">{formatCurrency(data.expenseReal)}</span>
                                      </p>
                                      <p className="text-xs text-gray-600">
                                        Beneficio: <span className="font-bold">{formatCurrency(data.benefitReal)}</span>
                                      </p>
                                    </>
                                  ) : (
                                    payload
                                      .filter((entry: any) => entry.value > 0)
                                      .map((entry: any, index: number) => {
                                        const realKey = `${entry.dataKey}_real`
                                        const realValue = data[realKey] || 0
                                        return (
                                          <p key={index} className="text-xs text-gray-600 mb-1">
                                            {entry.name}: <span className="font-bold">{formatCurrency(realValue)}</span>
                                          </p>
                                        )
                                      })
                                  )}
                                </div>
                              )
                            }
                            return null
                          }}
                        />
                        {chartViewType === 'income-expense-benefit' ? (
                          <>
                            <Bar dataKey="segment1" stackId="a" name="Segmento 1">
                              {barChartData.map((entry, index) => (
                                <Cell key={`seg1-${index}`} fill={entry.segment1Color} />
                              ))}
                            </Bar>
                            <Bar dataKey="segment2" stackId="a" name="Segmento 2">
                              {barChartData.map((entry, index) => (
                                <Cell key={`seg2-${index}`} fill={entry.segment2Color} />
                              ))}
                            </Bar>
                            <Bar dataKey="segment3" stackId="a" name="Segmento 3">
                              {barChartData.map((entry, index) => (
                                <Cell key={`seg3-${index}`} fill={entry.segment3Color} />
                              ))}
                            </Bar>
                          </>
                        ) : (
                          <>
                            {chartViewType === 'categories' ? (
                              <>
                                {/* Ordenar categorías por valor total (de menor a mayor) */}
                                {(() => {
                                  const sortedCategories = [...categorySummary.slice(0, 10)].sort((a, b) => a.total - b.total)
                                  return (
                                    <>
                                      {sortedCategories.map((cat, index) => (
                                        <Bar 
                                          key={cat.id_category} 
                                          dataKey={cat.ds_category} 
                                          stackId="a" 
                                          fill={colorsArray[index % colorsArray.length]}
                                        />
                                      ))}
                                      {categorySummary.length > 10 && (
                                        <Bar 
                                          dataKey="Otros" 
                                          stackId="a" 
                                          fill={colorsArray[7]}
                                        />
                                      )}
                                    </>
                                  )
                                })()}
                              </>
                            ) : (
                              <>
                                {/* Ordenar subcategorías por valor total (de menor a mayor) */}
                                {(() => {
                                  const sortedSubcategories = [...subcategorySummary.slice(0, 10)].sort((a, b) => a.total - b.total)
                                  return (
                                    <>
                                      {sortedSubcategories.map((subcat, index) => (
                                        <Bar 
                                          key={subcat.id_subcategory} 
                                          dataKey={subcat.ds_subcategory} 
                                          stackId="a" 
                                          fill={colorsArray[index % colorsArray.length]}
                                        />
                                      ))}
                                      {subcategorySummary.length > 10 && (
                                        <Bar 
                                          dataKey="Otros" 
                                          stackId="a" 
                                          fill={colorsArray[7]}
                                        />
                                      )}
                                    </>
                                  )
                                })()}
                              </>
                            )}
                          </>
                        )}
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                  {chartViewType === 'income-expense-benefit' && (
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-600">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: benefitColor }} />
                        Beneficio
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: expenseColor }} />
                        Gastos
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: incomeColor }} />
                        Ingresos
                      </div>
                    </div>
                  )}
                  {chartViewType === 'categories' && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-gray-600">
                      {[...categorySummary.slice(0, 6)].map((cat, index) => (
                        <div key={cat.id_category} className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: colorsArray[index % colorsArray.length] }}
                          />
                          {cat.ds_category}
                        </div>
                      ))}
                      {categorySummary.length > 6 && (
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorsArray[7] }} />
                          Otros
                        </div>
                      )}
                    </div>
                  )}
                  {chartViewType === 'subcategories' && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-gray-600">
                      {[...subcategorySummary.slice(0, 6)].map((sub, index) => (
                        <div key={sub.id_subcategory} className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: colorsArray[index % colorsArray.length] }}
                          />
                          {sub.ds_subcategory}
                        </div>
                      ))}
                      {subcategorySummary.length > 6 && (
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorsArray[7] }} />
                          Otros
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pie Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pie Chart Categorías */}
                      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Distribución por Categoría</h2>
                {categoryPieData.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-sm text-gray-500">No hay datos</p>
                  </div>
                ) : (
                  <div>
                    <div className="relative">
                      <ResponsiveContainer width="100%" height={250}>
                              <PieChart>
                                <Pie
                          data={categoryPieData}
                                  cx="50%"
                                  cy="50%"
                                  labelLine={false}
                                  label={false}
                          outerRadius={80}
                          innerRadius={40}
                                  fill="#8884d8"
                          dataKey="value"
                          onClick={(data: any, index: number, e: any) => {
                                    if (data && data.payload && e) {
                                      const entry = data.payload
                                      const nativeEvent = e.nativeEvent as MouseEvent | TouchEvent
                                      const clientX = 'touches' in nativeEvent ? nativeEvent.touches[0]?.clientX : nativeEvent.clientX
                                      const clientY = 'touches' in nativeEvent ? nativeEvent.touches[0]?.clientY : nativeEvent.clientY
                              setActiveTooltip({
                                        x: clientX || 0,
                                y: (clientY || 0) - 80,
                                data: {
                                  name: entry.name,
                                  value: entry.value,
                                  percentage: entry.percentage,
                                },
                                type: 'category'
                              })
                              setTimeout(() => setActiveTooltip(null), 3000)
                            }
                          }}
                        >
                            {categoryPieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={colorsArray[index % colorsArray.length]} />
                            ))}
                                </Pie>
                                <Tooltip 
                            wrapperStyle={{ zIndex: 9999 }}
                            contentStyle={{ backgroundColor: '#ffffff', border: '2px solid #d1d5db', borderRadius: '0.5rem', padding: '12px', opacity: 1, zIndex: 9999 }}
                                  content={({ active, payload }) => {
                                    // Deshabilitar tooltip en dispositivos táctiles para evitar duplicación
                                    if (typeof window !== 'undefined' && 'ontouchstart' in window) {
                                      return null
                                    }
                                    if (active && payload && payload.length) {
                                const data = payload[0].payload
                                      return (
                                  <div className="bg-white rounded-lg shadow-xl border-2 border-gray-300 p-3" style={{ opacity: 1, backgroundColor: '#ffffff' }}>
                                    <p className="text-sm font-semibold mb-2">{data.name}</p>
                                    <p className="text-base font-bold mb-1">{formatCurrency(data.value)}</p>
                                    <p className="text-xs text-gray-500">{data.percentage.toFixed(1)}%</p>
                                        </div>
                                      )
                                    }
                                    return null
                                  }}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                      {/* Total en el centro del donut */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mb-4 px-4">
                        <p className="text-[10px] sm:text-xs text-gray-500 mb-1">Total</p>
                        <p className="text-sm sm:text-base font-bold text-gray-900 text-center leading-tight max-w-[120px]">
                          {formatCurrency(categoryPieData.reduce((sum, item) => sum + item.value, 0))}
                        </p>
                      </div>
                    </div>
                    {/* Leyenda fuera */}
                    <div className="mt-4 space-y-1 max-h-32 overflow-y-auto">
                      {categoryPieData.map((entry, index) => (
                        <div key={index} className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                      <div 
                              className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: colorsArray[index % colorsArray.length] }}
                                      />
                            <span className="text-gray-700">{entry.name}</span>
                                    </div>
                          <span className="text-gray-600 font-medium">
                            {formatCurrency(entry.value)} ({entry.percentage.toFixed(1)}%)
                                      </span>
                                    </div>
                      ))}
                            </div>
                          </div>
                        )}
                      </div>

              {/* Pie Chart Subcategorías */}
                      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Distribución por Subcategoría</h2>
                {subcategoryPieData.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-sm text-gray-500">No hay datos</p>
                  </div>
                ) : (
                  <div className="relative">
                              <ResponsiveContainer width="100%" height={250}>
                                <PieChart>
                                  <Pie
                          data={subcategoryPieData}
                                    cx="50%"
                                    cy="50%"
                                    labelLine={false}
                                    label={false}
                          outerRadius={80}
                          innerRadius={40}
                                    fill="#8884d8"
                          dataKey="value"
                          onClick={(data: any, index: number, e: any) => {
                                      if (data && data.payload && e) {
                                        const entry = data.payload
                                        const nativeEvent = e.nativeEvent as MouseEvent | TouchEvent
                                        const clientX = 'touches' in nativeEvent ? nativeEvent.touches[0]?.clientX : nativeEvent.clientX
                                        const clientY = 'touches' in nativeEvent ? nativeEvent.touches[0]?.clientY : nativeEvent.clientY
                              setActiveTooltip({
                                          x: clientX || 0,
                                y: (clientY || 0) - 80,
                                data: {
                                  name: entry.name,
                                  value: entry.value,
                                  percentage: entry.percentage,
                                },
                                type: 'subcategory'
                              })
                              setTimeout(() => setActiveTooltip(null), 3000)
                            }
                          }}
                        >
                          {subcategoryPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={colorsArray[index % colorsArray.length]} />
                          ))}
                                  </Pie>
                                  <Tooltip 
                                    content={({ active, payload }) => {
                                      // Deshabilitar tooltip en dispositivos táctiles para evitar duplicación
                                      if (typeof window !== 'undefined' && 'ontouchstart' in window) {
                                        return null
                                      }
                                      if (active && payload && payload.length) {
                              const data = payload[0].payload
                                        return (
                                <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3" style={{ opacity: 1 }}>
                                  <p className="text-sm font-semibold mb-2">{data.name}</p>
                                  <p className="text-base font-bold mb-1">{formatCurrency(data.value)}</p>
                                  <p className="text-xs text-gray-500">{data.percentage.toFixed(1)}%</p>
                                          </div>
                                        )
                                      }
                                      return null
                                    }}
                                  />
                                </PieChart>
                              </ResponsiveContainer>
                    {/* Total en el centro del donut */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4" style={{ height: '250px' }}>
                      <p className="text-[10px] sm:text-xs text-gray-500 mb-1">Total</p>
                      <p className="text-sm sm:text-base font-bold text-gray-900 text-center leading-tight max-w-[120px]">
                        {formatCurrency(subcategoryPieData.reduce((sum, item) => sum + item.value, 0))}
                      </p>
                            </div>
                    {/* Leyenda fuera */}
                    <div className="mt-4 space-y-1 max-h-32 overflow-y-auto">
                      {subcategoryPieData.map((entry, index) => (
                        <div key={index} className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                      <div 
                              className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: colorsArray[index % colorsArray.length] }}
                                      />
                            <span className="text-gray-700">{entry.name}</span>
                          </div>
                          <span className="text-gray-600 font-medium">
                            {formatCurrency(entry.value)} ({entry.percentage.toFixed(1)}%)
                                        </span>
                                      </div>
                      ))}
                                    </div>
                                    </div>
                )}
                                  </div>
                            </div>
                          </div>
                        )}

        {/* Sección Detalle */}
        {activeSection === 'details' && (
          <div>
            <DetailsSection
            transactions={filteredDetails}
            categories={initialCategories}
            detailsTransactionTypeFilter={detailsTransactionTypeFilter}
            setDetailsTransactionTypeFilter={setDetailsTransactionTypeFilter}
            detailsSharingFilter={detailsSharingFilter}
            setDetailsSharingFilter={setDetailsSharingFilter}
            search={detailsSearch}
            setSearch={setDetailsSearch}
            setEditingTransaction={setEditingTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            filteredUserIds={filters.idUsers}
            page={detailsPage}
            pageSize={detailsPageSize}
            setPage={setDetailsPage}
            setPageSize={setDetailsPageSize}
          />
          </div>
        )}

        {/* Sección Comparador */}
        {activeSection === 'comparator' && (
          <div>
            <ComparatorSection
            cases={comparatorCases}
            comparisonResult={comparisonResult}
            addCase={addComparatorCase}
            removeCase={removeComparatorCase}
            updateCase={updateComparatorCase}
            isValidCase={isValidCase}
            categories={initialCategories}
            tags={initialTags}
            availableMonths={availableMonths}
            familyMembers={familyMembers}
          />
          </div>
        )}

        {/* Sección Presupuestos */}
        {activeSection === 'budgets' && (
          <BudgetAnalyticsTab idFamily={idFamily} idUser={idUser} />
        )}

        {/* Modal de edición */}
        {editingTransaction && (
          <EditTransactionModal
            transaction={editingTransaction}
            idFamily={idFamily}
            idUser={idUser}
            familyMembers={familyMembers}
            categories={initialCategories}
            tags={initialTags}
            onClose={() => setEditingTransaction(null)}
            onSave={() => {
              setEditingTransaction(null)
              refreshTransaction(editingTransaction.id_transaction)
            }}
          />
        )}

        {/* Tooltip móvil para pie charts */}
        {activeTooltip && (
          <>
            {/* Overlay para cerrar al tocar fuera */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setActiveTooltip(null)}
              onTouchStart={() => setActiveTooltip(null)}
            />
            {/* Tooltip */}
            <div
              className="fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 p-3"
              style={{
                left: `${activeTooltip.x}px`,
                top: `${activeTooltip.y}px`,
                transform: 'translateX(-50%)',
                opacity: 1,
                minWidth: '140px',
              }}
            >
              <button
                onClick={() => setActiveTooltip(null)}
                className="absolute top-1 right-1 text-gray-400 hover:text-gray-600 active:text-gray-800 text-xl leading-none w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors"
                aria-label="Cerrar"
              >
                ×
              </button>
              <p className="text-sm font-semibold mb-2 pr-4">{activeTooltip.data.name}</p>
              <p className="text-base font-bold mb-1">{formatCurrency(activeTooltip.data.value)}</p>
              <p className="text-xs text-gray-500">{activeTooltip.data.percentage.toFixed(1)}%</p>
            </div>
          </>
        )}

      </div>
    </div>
  )
}

// Componente de Filtros
function FiltersPanel({
  filters,
  setFilters,
  familyMembers,
  categories,
  tags,
  availableMonths,
  activeSection,
}: {
  filters: AnalyticsFilters
  setFilters: (filters: AnalyticsFilters) => void
  familyMembers: FamilyMember[]
  categories: Category[]
  tags: Tag[]
  availableMonths: Array<{ value: string; label: string }>
  activeSection: ActiveSection
}) {
  const updateArrayFilter = (key: 'idUsers' | 'idCategories' | 'idSubcategories' | 'idTags' | 'monthsDeclared', value: string, checked: boolean) => {
    const current = filters[key] || []
    if (checked) {
      setFilters({ ...filters, [key]: [...current, value] })
    } else {
      setFilters({ ...filters, [key]: current.filter(v => v !== value) })
    }
  }

  return (
    <div className="space-y-4">
      {activeSection !== 'comparator' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {/* Categorías */}
          <div>
            <label className="block text-xs font-medium mb-2 text-gray-700">Categorías</label>
            <CompactMultiSelect
              items={categories.map(cat => ({ id: cat.id_category, label: cat.ds_category }))}
              selectedIds={filters.idCategories || []}
              onToggle={(id: string, checked: boolean) => updateArrayFilter('idCategories', id, checked)}
            />
          </div>

          {/* Subcategorías */}
          <div>
            <label className="block text-xs font-medium mb-2 text-gray-700">Subcategorías</label>
            <SubcategoriesFilter
              categories={categories}
              selectedSubcategories={filters.idSubcategories || []}
              onSubcategoryToggle={(subcatId: string, checked: boolean) => updateArrayFilter('idSubcategories', subcatId, checked)}
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-medium mb-2 text-gray-700">Tags</label>
            <CompactMultiSelect
              items={tags.map(tag => ({ id: tag.id_tag, label: tag.ds_tag }))}
              selectedIds={filters.idTags || []}
              onToggle={(id: string, checked: boolean) => updateArrayFilter('idTags', id, checked)}
            />
          </div>

          {/* Mes Declarado */}
          <div>
            <label className="block text-xs font-medium mb-2 text-gray-700">Mes Declarado</label>
            <CompactMultiSelect
              items={availableMonths.map(m => ({ id: m.value, label: m.label }))}
              selectedIds={filters.monthsDeclared || []}
              onToggle={(id: string, checked: boolean) => updateArrayFilter('monthsDeclared', id, checked)}
            />
                                                </div>

          {/* Personas Afectadas */}
          <div>
            <label className="block text-xs font-medium mb-2 text-gray-700">Personas Afectadas</label>
            <CompactMultiSelect
              items={familyMembers.map(m => ({ id: m.id_user, label: m.ds_user || m.ds_email }))}
              selectedIds={filters.idUsers || []}
              onToggle={(id: string, checked: boolean) => updateArrayFilter('idUsers', id, checked)}
            />
                          </div>
        </div>
      )}

      {/* Filtros de fecha (siempre visibles en comparador) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium mb-2 text-gray-700">Fecha Desde</label>
          <input
            type="date"
            value={filters.dateFrom || ''}
            onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value || null })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#90EBD6] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/20"
          />
                                          </div>

        <div>
          <label className="block text-xs font-medium mb-2 text-gray-700">Fecha Hasta</label>
          <input
            type="date"
            value={filters.dateTo || ''}
            onChange={(e) => setFilters({ ...filters, dateTo: e.target.value || null })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#90EBD6] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/20"
          />
                            </div>

        <div>
          <label className="block text-xs font-medium mb-2 text-gray-700">Mes Declarado Desde</label>
          <select
            value={filters.startMonth || ''}
            onChange={(e) => setFilters({ ...filters, startMonth: e.target.value || null })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#90EBD6] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/20"
          >
            <option value="">Todos</option>
            {availableMonths.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
                                        </div>

        <div>
          <label className="block text-xs font-medium mb-2 text-gray-700">Mes Declarado Hasta</label>
          <select
            value={filters.endMonth || ''}
            onChange={(e) => setFilters({ ...filters, endMonth: e.target.value || null })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#90EBD6] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/20"
          >
            <option value="">Todos</option>
            {availableMonths.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
                                        </div>
      </div>
    </div>
  )
}

/** Minúsculas, sin tildes y con los espacios normalizados: para buscar sin preocuparse de cómo se escribe. */
function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Texto en el que busca el buscador de Detalle: comentario, tag, vertical, subvertical, fecha e importe. */
function transactionSearchText(t: TransactionWithRelations): string {
  const [year, month, day] = (t.dt_date || '').slice(0, 10).split('-')
  const amounts = [t.ft_amount, ...(t.users || []).map(u => u.ft_amount_user)]
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
    .flatMap(value => [String(value), value.toFixed(2), value.toFixed(2).replace('.', ',')])
  const parts = [
    t.ds_comments,
    t.tag?.ds_tag,
    t.category?.ds_category,
    t.subcategory?.ds_subcategory,
    t.dt_date,
    day && month && year ? `${day}/${month}/${year}` : '',
    t.dt_date ? formatDate(t.dt_date, 'long') : '',
    t.ds_month_declared,
    ...amounts,
  ]
  return normalizeSearch(parts.filter(Boolean).join(' '))
}

// Componente de Sección Detalle
function DetailsSection({
  transactions,
  categories,
  detailsTransactionTypeFilter,
  setDetailsTransactionTypeFilter,
  detailsSharingFilter,
  setDetailsSharingFilter,
  search,
  setSearch,
  setEditingTransaction,
  onDeleteTransaction,
  filteredUserIds,
  page,
  pageSize,
  setPage,
  setPageSize,
}: {
  transactions: TransactionWithRelations[]
  categories: Category[]
  detailsTransactionTypeFilter: { income: boolean; expense: boolean }
  setDetailsTransactionTypeFilter: (value: { income: boolean; expense: boolean }) => void
  detailsSharingFilter: 'all' | 'solo' | 'shared'
  setDetailsSharingFilter: (value: 'all' | 'solo' | 'shared') => void
  search: string
  setSearch: (value: string) => void
  setEditingTransaction: (transaction: TransactionWithRelations | null) => void
  onDeleteTransaction: (idTransaction: string) => void
  filteredUserIds?: string[] | null
  page: number
  pageSize: number
  setPage: (value: number) => void
  setPageSize: (value: number) => void
}) {
  // Expandir transacciones con múltiples ft_amount_user distintos
  // Si hay usuarios filtrados, obtener ft_amount_user de esos usuarios
  // Si no hay usuarios filtrados, obtener todos los ft_amount_user únicos
  const expandedTransactions = transactions.flatMap(t => {
    if (!t.users || t.users.length === 0) {
      // Si no hay usuarios, mostrar 1 fila con ft_amount_user = 0
      return [{
        ...t,
        ft_amount_user: 0,
        uniqueKey: `${t.id_transaction}-0`
      }]
    }

    // Si hay usuarios filtrados, obtener ft_amount_user de esos usuarios
    // Si no hay usuarios filtrados, obtener todos los ft_amount_user únicos
    let relevantUsers = t.users
    if (filteredUserIds && filteredUserIds.length > 0) {
      relevantUsers = t.users.filter(u => filteredUserIds.includes(u.id_user))
    }

    if (relevantUsers.length === 0) {
      return [{
        ...t,
        ft_amount_user: 0,
        uniqueKey: `${t.id_transaction}-0`
      }]
    }

    // Obtener valores únicos de ft_amount_user de los usuarios relevantes
    const uniqueAmounts = Array.from(new Set(relevantUsers.map(u => u.ft_amount_user)))
    
    // Si solo hay un valor único, mostrar 1 fila
    if (uniqueAmounts.length === 1) {
      return [{
        ...t,
        ft_amount_user: uniqueAmounts[0],
        uniqueKey: `${t.id_transaction}-${uniqueAmounts[0]}`
      }]
    }

    // Si hay múltiples valores distintos, mostrar una fila por cada valor
    return uniqueAmounts.map(amount => ({
      ...t,
      ft_amount_user: amount,
      uniqueKey: `${t.id_transaction}-${amount}`
    }))
  })

  const totalPages = Math.max(1, Math.ceil(expandedTransactions.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const pagedTransactions = expandedTransactions.slice(startIndex, startIndex + pageSize)

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Detalle de Transacciones</h2>

        {/* Buscador: comentario, tag, vertical, subvertical, fecha e importe */}
        <div className="relative mb-4">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Buscar por comentario, tag, vertical, subvertical, fecha o importe…"
            aria-label="Buscar transacciones"
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#90EBD6] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/30"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setPage(1)
              }}
              aria-label="Borrar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-1.5 text-gray-400 hover:text-gray-700"
            >
              ✕
            </button>
          )}
        </div>

        {/* Botones de filtro de tipo (toggle) */}
        <div className="flex gap-2 mb-3">
          <button
            onClick={() => setDetailsTransactionTypeFilter({
              ...detailsTransactionTypeFilter,
              income: !detailsTransactionTypeFilter.income
            })}
            className={`flex-1 px-4 py-3 rounded-xl border-2 transition-all ${
              detailsTransactionTypeFilter.income
                ? 'border-[#90EBD6] bg-[#90EBD6]/10 text-[#0d9488] font-semibold'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            Ingresos
          </button>
          <button
            onClick={() => setDetailsTransactionTypeFilter({
              ...detailsTransactionTypeFilter,
              expense: !detailsTransactionTypeFilter.expense
            })}
            className={`flex-1 px-4 py-3 rounded-xl border-2 transition-all ${
              detailsTransactionTypeFilter.expense
                ? 'border-[#90EBD6] bg-[#90EBD6]/10 text-[#0d9488] font-semibold'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            Gastos
          </button>
        </div>

        {/* Filtro de compartición */}
        <div className="flex gap-2 mb-6">
          {([
            { value: 'all', label: 'Todas' },
            { value: 'solo', label: 'Solo mías' },
            { value: 'shared', label: 'Compartidas' },
          ] as { value: 'all' | 'solo' | 'shared'; label: string }[]).map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setDetailsSharingFilter(value)}
              className={`flex-1 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                detailsSharingFilter === value
                  ? 'bg-orange-100 text-orange-700 ring-2 ring-orange-300'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Controles de paginación */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="text-xs text-gray-600">
            Mostrando {expandedTransactions.length === 0 ? 0 : startIndex + 1}
            {' '}a {Math.min(startIndex + pageSize, expandedTransactions.length)} de {expandedTransactions.length}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600">Por página</label>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
              className="rounded-md border border-gray-300 px-2 py-1 text-xs"
            >
              {[10, 20, 50].map(size => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <button
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="rounded-md border border-gray-300 px-2 py-1 text-xs disabled:opacity-50"
            >
              ‹
            </button>
            <span className="text-xs text-gray-600">
              {currentPage}/{totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="rounded-md border border-gray-300 px-2 py-1 text-xs disabled:opacity-50"
            >
              ›
            </button>
          </div>
        </div>

        {/* Tabla de transacciones */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Fecha</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Tipo</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Categoría</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Subcategoría</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Personas Afectadas</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Comentario</th>
                <th className="text-right py-3 px-4 text-xs font-semibold text-gray-700">Importe</th>
                <th className="text-right py-3 px-4 text-xs font-semibold text-gray-700">Importe por persona</th>
                <th className="text-center py-3 px-4 text-xs font-semibold text-gray-700">Acciones</th>
                                    </tr>
                                  </thead>
            <tbody>
              {pagedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-sm text-gray-500">
                    No hay transacciones
                                          </td>
                </tr>
              ) : (
                pagedTransactions.map(t => (
                  <tr key={t.uniqueKey} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-900">{formatDate(t.dt_date, 'long')}</td>
                    <td className="py-3 px-4 text-sm">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        t.transactionType === 'Income' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {t.transactionType === 'Income' ? 'Ingreso' : 'Gasto'}
                      </span>
                                          </td>
                    <td className="py-3 px-4 text-sm text-gray-900">{t.category?.ds_category || '-'}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{t.subcategory?.ds_subcategory || '-'}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">
                      {t.users && t.users.length > 0 
                        ? t.users.map(u => u.ds_user || 'Sin nombre').join(', ')
                        : '-'
                      }
                                          </td>
                    <td className="py-3 px-4 text-sm text-gray-900">
                      {t.ds_comments || '-'}
                      {t.ds_location_url && (
                        <a href={t.ds_location_url} target="_blank" rel="noopener noreferrer" className="ml-1.5 no-underline" title={t.ds_place_name ? `${t.ds_place_name} · Ver en Google Maps` : 'Ver sitio del pago en Google Maps'} aria-label="Ver sitio del pago en Google Maps">
                          📍
                        </a>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm text-right font-semibold text-gray-900">
                      {formatCurrency(t.ft_amount || 0)}
                                          </td>
                    <td className="py-3 px-4 text-sm text-right font-semibold text-gray-700">
                      {formatCurrency(t.ft_amount_user || 0)}
                                          </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <button
                          onClick={() => setEditingTransaction(t)}
                          className="text-gray-600 hover:text-gray-900 transition-colors"
                          title="Editar"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                          </svg>
                        </button>
                        <button
                          onClick={() => onDeleteTransaction(t.id_transaction)}
                          className="text-red-500 hover:text-red-700 transition-colors"
                          title="Borrar"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                          </svg>
                        </button>
                      </div>
                                          </td>
                                        </tr>
                ))
              )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                </div>
              )
}

// Componente de Sección Comparador
function ComparatorSection({
  cases,
  comparisonResult,
  addCase,
  removeCase,
  updateCase,
  isValidCase,
  categories,
  tags,
  availableMonths,
  familyMembers,
}: {
  cases: ComparatorCase[]
  comparisonResult: MultiCaseComparison | null
  addCase: () => void
  removeCase: (id: string) => void
  updateCase: (id: string, updates: Partial<ComparatorCase>) => void
  isValidCase: (case_: ComparatorCase) => boolean
  categories: Category[]
  tags: Tag[]
  availableMonths: Array<{ value: string; label: string }>
  familyMembers: FamilyMember[]
}) {
                  return (
                  <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900">
              Comparador de Casuísticas
              <span className="ml-2 inline-flex">
                <HelpTooltip content="Compara gastos entre familiares, facturas, hobbies, tags, etc." />
              </span>
            </h2>
          </div>
          <button
            onClick={addCase}
            className="px-4 py-2 rounded-lg bg-[#90EBD6] text-white font-medium hover:bg-[#0d9488] transition-colors"
          >
            + Añadir Caso
          </button>
        </div>

        {/* Tabla de casuísticas */}
        <div className="overflow-x-auto mb-6">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Caso</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Mes Declarado</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Categoría</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Subcategoría</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Tag</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Personas Afectadas</th>
                <th className="text-center py-3 px-4 text-xs font-semibold text-gray-700">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-sm text-gray-500">
                    Añade al menos 2 casuísticas para comparar
                  </td>
                </tr>
              ) : (
                cases.map((case_, index) => (
                  <tr key={case_.id} className="border-b border-gray-100">
                    <td className="py-3 px-4 text-sm font-semibold text-gray-900">
                      {case_.label || `Caso ${String.fromCharCode(65 + index)}`}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={case_.monthDeclared || ''}
                        onChange={(e) => updateCase(case_.id, { monthDeclared: e.target.value || null })}
                        className="w-full rounded-lg border border-gray-200 px-2 py-1 text-sm"
                      >
                        <option value="">-</option>
                        {availableMonths.map(m => (
                          <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={case_.idCategory || ''}
                        onChange={(e) => updateCase(case_.id, { idCategory: e.target.value || null })}
                        className="w-full rounded-lg border border-gray-200 px-2 py-1 text-sm"
                      >
                        <option value="">-</option>
                        {categories.map(cat => (
                          <option key={cat.id_category} value={cat.id_category}>{cat.ds_category}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      {case_.idCategory ? (
                        <ComparatorSubcategoriesLoader
                          categoryId={case_.idCategory}
                          value={case_.idSubcategory || ''}
                          onChange={(val) => updateCase(case_.id, { idSubcategory: val || null })}
                        />
                      ) : (
                        <select
                          disabled
                          className="w-full rounded-lg border border-gray-200 px-2 py-1 text-sm bg-gray-100"
                        >
                          <option value="">Selecciona categoría primero</option>
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-4">
                        <select
                        value={case_.idTag || ''}
                        onChange={(e) => updateCase(case_.id, { idTag: e.target.value || null })}
                        className="w-full rounded-lg border border-gray-200 px-2 py-1 text-sm"
                      >
                        <option value="">-</option>
                        {tags.map(tag => (
                          <option key={tag.id_tag} value={tag.id_tag}>{tag.ds_tag}</option>
                          ))}
                        </select>
                    </td>
                    <td className="py-3 px-4">
                      <CompactMultiSelect
                        items={familyMembers.map(m => ({ id: m.id_user, label: m.ds_user || 'Sin nombre' }))}
                        selectedIds={case_.idUsers || []}
                        onToggle={(id: string, checked: boolean) => {
                          const currentUsers = case_.idUsers || []
                          const newUsers = checked
                            ? [...currentUsers, id]
                            : currentUsers.filter(u => u !== id)
                          updateCase(case_.id, { idUsers: newUsers.length > 0 ? newUsers : null })
                        }}
                      />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => removeCase(case_.id)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
                </div>

        {/* Resultados de comparación */}
        {comparisonResult && cases.length >= 2 && cases.every(c => isValidCase(c)) && (
                  <div className="space-y-6">
            {/* Comparación Total - Métricas en la misma tarjeta */}
                    <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Comparación Total</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Tarjeta de Ingresos */}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Ingresos</h4>
                  <div className="space-y-2">
                    {comparisonResult.cases.map((result, index) => (
                      <div key={result.case.id}>
                        <p className="text-xs text-gray-500">{result.case.label || `Caso ${String.fromCharCode(65 + index)}`}</p>
                        <p className="text-lg font-bold" style={{ color: colors.income }}>
                          {formatCurrency(result.income)}
                        </p>
                            </div>
                    ))}
                          </div>
                        </div>

                {/* Tarjeta de Gastos */}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Gastos</h4>
                  <div className="space-y-2">
                    {comparisonResult.cases.map((result, index) => (
                      <div key={result.case.id}>
                        <p className="text-xs text-gray-500">{result.case.label || `Caso ${String.fromCharCode(65 + index)}`}</p>
                        <p className="text-lg font-bold" style={{ color: colors.expense }}>
                          {formatCurrency(result.expense)}
                        </p>
                            </div>
                    ))}
                          </div>
                        </div>

                {/* Tarjeta de Beneficios */}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Beneficios</h4>
                  <div className="space-y-2">
                    {comparisonResult.cases.map((result, index) => (
                      <div key={result.case.id}>
                        <p className="text-xs text-gray-500">{result.case.label || `Caso ${String.fromCharCode(65 + index)}`}</p>
                        <p className={`text-lg font-bold ${result.benefit >= 0 ? 'text-[#14B8A6]' : 'text-[#f18a8a]'}`}>
                          {formatCurrency(result.benefit)}
                        </p>
                            </div>
                    ))}
                          </div>
                        </div>
                      </div>
                    </div>

            {/* Comparación por Categoría */}
                    <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Comparación por Categoría</h3>
                        <div className="overflow-x-auto">
                <table className="w-full">
                            <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-700">Categoría</th>
                      {comparisonResult.cases.map((result, index) => (
                        <th key={result.case.id} className="text-right py-3 px-4 text-xs font-semibold text-gray-700">
                          {result.case.label || `Caso ${String.fromCharCode(65 + index)}`}
                                </th>
                      ))}
                              </tr>
                            </thead>
                  <tbody>
                    {comparisonResult.categoryComparison.map(cat => (
                      <tr key={cat.id_category} className="border-b border-gray-100">
                        <td className="py-3 px-4 text-sm text-gray-900">{cat.category}</td>
                        {comparisonResult.cases.map(result => (
                          <td key={result.case.id} className="py-3 px-4 text-sm text-right font-semibold text-gray-900">
                            {formatCurrency(cat.values[result.case.id] || 0)}
                                  </td>
                        ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                      </div>
                    </div>

            {/* Top 5 separados por métrica y caso */}
                    <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Top 5 Gastos, Categorías y Subcategorías</h3>
              
              {/* Top 5 Gastos - Separado por caso */}
              <div className="mb-6">
                <h4 className="text-base font-semibold text-gray-900 mb-3">Top 5 Gastos</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {comparisonResult.cases.map((result, index) => (
                    <div key={result.case.id} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <h5 className="text-sm font-semibold text-gray-700 mb-2">
                        {result.case.label || `Caso ${String.fromCharCode(65 + index)}`}
                      </h5>
                          <div className="space-y-2">
                        {result.top5Expenses.map((expense) => (
                          <div key={expense.id_transaction} className="flex items-start justify-between gap-2 pb-2 border-b border-gray-200 last:border-0">
                            <div className="flex-1">
                              <div className="text-sm text-gray-900 font-medium">
                                {expense.ds_comments ? (
                                  <>{expense.ds_comments} - {expense.category?.ds_category || '-'}</>
                                ) : (
                                  <>{expense.category?.ds_category || '-'}</>
                                )}
                                {expense.subcategory?.ds_subcategory && (
                                  <> - {expense.subcategory.ds_subcategory}</>
                            )}
                          </div>
                              <div className="text-xs text-gray-400 mt-1">
                                {formatDate(expense.dt_date, 'long')}
                        </div>
                                  </div>
                            <div className="text-sm font-semibold text-gray-900">
                              {formatCurrency(expense.ft_amount || 0)}
                                </div>
                          </div>
                        ))}
                    </div>
                    </div>
                  ))}
                                              </div>
                                </div>

              {/* Top 5 Categorías - Separado por caso */}
              <div className="mb-6">
                <h4 className="text-base font-semibold text-gray-900 mb-3">Top 5 Categorías</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {comparisonResult.cases.map((result, index) => (
                    <div key={result.case.id} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <h5 className="text-sm font-semibold text-gray-700 mb-2">
                        {result.case.label || `Caso ${String.fromCharCode(65 + index)}`}
                      </h5>
                      <div className="space-y-2">
                        {result.top5Categories.map((cat) => (
                          <div key={cat.id_category} className="flex items-start justify-between gap-2 pb-2 border-b border-gray-200 last:border-0">
                                      <div className="flex-1">
                              <div className="text-sm text-gray-900 font-medium">
                                {cat.ds_category}
                                        </div>
                              <div className="text-xs text-gray-400 mt-1">
                                {cat.percentage.toFixed(1)}%
                                        </div>
                                      </div>
                            <div className="text-sm font-semibold text-gray-900">
                              {formatCurrency(cat.total)}
                            </div>
                                    </div>
                                  ))}
                                </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

              {/* Top 5 Subcategorías - Separado por caso */}
                                      <div>
                <h4 className="text-base font-semibold text-gray-900 mb-3">Top 5 Subcategorías</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {comparisonResult.cases.map((result, index) => (
                    <div key={result.case.id} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <h5 className="text-sm font-semibold text-gray-700 mb-2">
                        {result.case.label || `Caso ${String.fromCharCode(65 + index)}`}
                      </h5>
                      <div className="space-y-2">
                        {result.top5Subcategories.map((subcat) => (
                          <div key={subcat.id_subcategory} className="flex items-start justify-between gap-2 pb-2 border-b border-gray-200 last:border-0">
                            <div className="flex-1">
                              <div className="text-sm text-gray-900 font-medium">
                                          {subcat.ds_subcategory}
                                      </div>
                              <div className="text-xs text-gray-400 mt-1">
                                {subcat.percentage.toFixed(1)}%
                                    </div>
                                </div>
                            <div className="text-sm font-semibold text-gray-900">
                              {formatCurrency(subcat.total)}
                              </div>
                            </div>
                        ))}
                              </div>
                                          </div>
                                    ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

        {cases.length < 2 && (
          <div className="text-center py-8 text-sm text-gray-500">
            Necesitas al menos 2 casuísticas válidas para comparar
                              </div>
                            )}
                                        </div>
                    </div>
                  )
}

// Componente para filtrar subcategorías (carga dinámicamente)
function SubcategoriesFilter({
  categories,
  selectedSubcategories,
  onSubcategoryToggle,
}: {
  categories: Category[]
  selectedSubcategories: string[]
  onSubcategoryToggle: (subcatId: string, checked: boolean) => void
}) {
  const [subcategoriesMap, setSubcategoriesMap] = useState<Record<string, Array<{ id_subcategory: string; ds_subcategory: string }>>>({})
  const [loadingCategories, setLoadingCategories] = useState<Set<string>>(new Set())

  // Cargar subcategorías para todas las categorías
  useEffect(() => {
    const loadAllSubcategories = async () => {
      const map: Record<string, Array<{ id_subcategory: string; ds_subcategory: string }>> = {}
      for (const cat of categories) {
        try {
          setLoadingCategories(prev => new Set(prev).add(cat.id_category))
          const subs = await getSubcategoriesByCategory(supabase, cat.id_category)
          map[cat.id_category] = subs.map(s => ({
            id_subcategory: s.id_subcategory,
            ds_subcategory: s.ds_subcategory,
          }))
        } catch (err) {
          console.error(`Error al cargar subcategorías de ${cat.ds_category}:`, err)
          map[cat.id_category] = []
        } finally {
          setLoadingCategories(prev => {
            const newSet = new Set(prev)
            newSet.delete(cat.id_category)
            return newSet
          })
        }
      }
      setSubcategoriesMap(map)
    }
    loadAllSubcategories()
  }, [categories])

  const allSubcategories = Object.values(subcategoriesMap).flat()

  return (
    <CompactMultiSelect
      items={allSubcategories.map(s => ({ id: s.id_subcategory, label: s.ds_subcategory }))}
      selectedIds={selectedSubcategories}
      onToggle={onSubcategoryToggle}
    />
  )
}

// Componente helper para cargar subcategorías en el comparador
function ComparatorSubcategoriesLoader({
  categoryId,
  value,
  onChange,
}: {
  categoryId: string
  value: string
  onChange: (value: string) => void
}) {
  const [subcategories, setSubcategories] = useState<Array<{ id_subcategory: string; ds_subcategory: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const subs = await getSubcategoriesByCategory(supabase, categoryId)
        setSubcategories(subs.map(s => ({
                                  id_subcategory: s.id_subcategory,
          ds_subcategory: s.ds_subcategory,
        })))
      } catch (err) {
        console.error('Error al cargar subcategorías:', err)
        setSubcategories([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [categoryId])

  return (
                        <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-gray-200 px-2 py-1 text-sm"
      disabled={loading}
    >
      <option value="">-</option>
      {subcategories.map(subcat => (
                            <option key={subcat.id_subcategory} value={subcat.id_subcategory}>
                              {subcat.ds_subcategory}
                            </option>
                          ))}
                        </select>
  )
}

// Componente CompactMultiSelect para filtros más compactos
function CompactMultiSelect({
  items,
  selectedIds,
  onToggle,
}: {
  items: Array<{ id: string; label: string }>
  selectedIds: string[]
  onToggle: (id: string, checked: boolean) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selectedCount = selectedIds.length
  const normalizedQuery = normalizeSearch(query)
  const visibleItems = normalizedQuery
    ? items.filter(item => normalizeSearch(item.label).includes(normalizedQuery))
    : items
  const close = () => {
    setIsOpen(false)
    setQuery('')
  }
                              
                              return (
    <div className="relative">
                                      <button
        type="button"
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-left bg-white hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/20 focus:border-[#90EBD6] flex items-center justify-between"
      >
        <span className="text-gray-700">
          {selectedCount === 0 ? 'Seleccionar...' : `${selectedCount} seleccionado${selectedCount > 1 ? 's' : ''}`}
        </span>
        <svg className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                      </button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <div className="absolute z-20 mt-1 w-full bg-white rounded-lg border border-gray-200 shadow-lg max-h-64 overflow-y-auto">
            <div className="sticky top-0 border-b border-gray-100 bg-white p-2">
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') close()
                  if (e.key === 'Enter') e.preventDefault()
                }}
                placeholder="Escribe para buscar…"
                aria-label="Buscar opción"
                className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-sm focus:border-[#90EBD6] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/30"
              />
            </div>
            {visibleItems.length === 0 && <p className="px-3 py-3 text-sm text-gray-400">Sin resultados</p>}
            {visibleItems.map(item => (
              <label key={item.id} className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={(e) => onToggle(item.id, e.target.checked)}
                  className="rounded border-gray-300"
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="text-sm text-gray-700">{item.label}</span>
              </label>
            ))}
                                    </div>
          </>
        )}
    </div>
  )
}
