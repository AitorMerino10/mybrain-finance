'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import {
  getCategoriesByType,
  getSubcategoriesByCategory,
  getTransactionTypeId,
} from '@/lib/categories'
import { getTagsByFamily } from '@/lib/tags'
import { getFamilyMembers, type FamilyMember } from '@/lib/family'
import { createTransaction } from '@/lib/transactions'
import { checkBudgetAlerts } from '@/lib/push-client'
import { replaceIncomeAllocations, type AllocationRow } from '@/lib/income-allocations'
import IncomeAllocationEditor, { allocationIsValid } from './IncomeAllocationEditor'
import {
  budgetTypesForUsers,
  getBudgetSubtypes,
  getBudgetTypes,
  getSubcategoryBudgetDefaults,
  getUserBudgetHistory,
  type CurrentUserBudget,
  type BudgetSubtype,
  type BudgetType,
  type SubcategoryBudgetDefault,
} from '@/lib/budgets'
import { getTodayISOString, getCurrentMonthYear, convertMonthYearToDBFormat } from '@/lib/date-utils'
import { incomeHasNoDefaultBudget, usersHaveBudgets } from '@/lib/transaction-budget-rules'
import { validateTransactionForm } from '@/types/transactions'
import { trackTestTransaction } from '@/lib/test-records'
import type {
  TransactionTypeName,
  Category,
  Subcategory,
  TransactionFormData,
  Tag,
} from '@/types/transactions'
import CategoryModal from './CategoryModal'
import SubcategoryModal from './SubcategoryModal'
import TagModal from './TagModal'
import TagPicker from './TagPicker'
import HelpTooltip from './HelpTooltip'
import PlacePicker from './PlacePicker'
import { GastroLinkField, useGastroLink } from './gastro/GastroLinkField'
import PendingPicker from './PendingPicker'
import { DuplicateDialog, DuplicateNotice } from './DuplicateWarning'
import { findPossibleDuplicates, pendingMatches, type PossibleDuplicate } from '@/lib/duplicates'
import type { PendingTransaction } from '@/lib/pending'
import { useHabitualExpenses, useUsualPlaces } from './useUsualPlaces'
import { placesMatch, placeToTransactionFields, type HabitualExpense, type PlaceValue } from '@/lib/places'
import {
  EVERY_MONTHS_OPTIONS,
  addDaysTo,
  createRecurringExpense,
  deleteRecurringExpense,
  describeSchedule,
  nextOccurrenceAfter,
  startDateFor,
} from '@/lib/recurring'

interface TransactionFormProps {
  transactionType: TransactionTypeName
  idFamily: string
  idUser: string
  onSuccess?: () => void
  onCancel?: () => void
  /** Valores con los que arranca el formulario (p. ej. un gasto pendiente del móvil) */
  initialValues?: {
    amount: number
    date: string
    comments?: string | null
    place?: PlaceValue | null
    /** Gasto recurrente del que viene (se guarda en la transacción) y datos con los que se rellena el formulario */
    recurringId?: string | null
    categoryId?: string | null
    subcategoryId?: string | null
    budgetTypeId?: string | null
    budgetSubtypeId?: string | null
    userIds?: string[]
  }
  /** Se llama justo después de crear la transacción (también con "Guardar y nueva") */
  onCreated?: (idTransaction: string) => void | Promise<void>
  /** false: no se ofrece relacionarlo con Gastro (el formulario ya se ha abierto desde allí) */
  gastroLink?: boolean
  /** Se llama al terminar "Guardar y crear otra", con el formulario ya vacío */
  onSavedAndNew?: () => void
  /** Gastos precreados (móvil y recurrentes) que se enseñan dentro del formulario */
  pendingItems?: PendingTransaction[]
  /** Precreado que se está completando */
  activePendingId?: string | null
  onUsePending?: (item: PendingTransaction | null) => void
  /** Borra el precreado que se está completando porque el gasto ya existía */
  onDiscardPending?: () => void
}

export default function TransactionForm({
  transactionType,
  idFamily,
  idUser,
  onSuccess,
  onCancel,
  initialValues,
  onCreated,
  onSavedAndNew,
  pendingItems = [],
  activePendingId = null,
  onUsePending,
  onDiscardPending,
  gastroLink = true,
}: TransactionFormProps) {
  const [formData, setFormData] = useState<TransactionFormData>({
    id_type: '',
    id_category: null,
    id_subcategory: null,
    ft_amount: 0,
    dt_date: getTodayISOString(),
    ds_month_declared: getCurrentMonthYear(),
    id_tag: null,
    id_budget_type: null,
    selectedUsers: [],
    ds_comments: null,
  })

  const [categories, setCategories] = useState<Category[]>([])
  const [subcategories, setSubcategories] = useState<Subcategory[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [budgetTypes, setBudgetTypes] = useState<BudgetType[]>([])
  const [budgetSubtypes, setBudgetSubtypes] = useState<BudgetSubtype[]>([])
  // Presupuestos creados: si la persona aún no tiene ninguno, no se exige asociarlos
  const [budgetVersions, setBudgetVersions] = useState<CurrentUserBudget[]>([])
  // Reparto personalizado del ingreso entre partidas (null = por defecto, no se guarda nada)
  const [incomeAllocation, setIncomeAllocation] = useState<AllocationRow[] | null>(null)
  const [budgetDefaults, setBudgetDefaults] = useState<SubcategoryBudgetDefault[]>([])
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([])
  const submitModeRef = useRef<'save' | 'saveAndNew'>('save')
  const [loading, setLoading] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [loadingSubcategories, setLoadingSubcategories] = useState(false)
  const [loadingTags, setLoadingTags] = useState(true)
  const [loadingFamilyMembers, setLoadingFamilyMembers] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [showSubcategoryModal, setShowSubcategoryModal] = useState(false)
  const [showTagModal, setShowTagModal] = useState(false)
  const [amountInputValue, setAmountInputValue] = useState<string>('')
  const [place, setPlace] = useState<PlaceValue | null>(null)
  const usualPlaces = useUsualPlaces(
    idFamily,
    transactionType === 'Expense' ? formData.id_category : null,
    formData.id_subcategory
  )
  const habitualExpenses = useHabitualExpenses(idFamily, transactionType === 'Expense')
  const gastro = useGastroLink(idFamily, idUser, null, gastroLink && transactionType === 'Expense')
  // Repetir el gasto (crea un gasto recurrente que llega como pendiente el día que toca)
  const [repeatEnabled, setRepeatEnabled] = useState(false)
  const [repeatEvery, setRepeatEvery] = useState(1)
  const [repeatDay, setRepeatDay] = useState<number | null>(null)

  // Posibles duplicados: se buscan mientras se escribe y se vuelven a comprobar al guardar
  const [duplicates, setDuplicates] = useState<PossibleDuplicate[]>([])
  // Lo que se enseña al guardar: ahí la fecha ya es la definitiva (null = pop-up cerrado)
  const [dialogMatches, setDialogMatches] = useState<{ duplicates: PossibleDuplicate[]; pending: PendingTransaction[] } | null>(null)
  // La fecha arranca en hoy: hasta que se cambia no dice nada, y se busca solo por importe
  const [dateChosen, setDateChosen] = useState(Boolean(initialValues))
  // Un precreado parecido solo importa si se está creando un gasto nuevo a mano
  const similarPendingFor = (date: string | null) =>
    transactionType === 'Expense' && !activePendingId
      ? pendingItems.filter((item) => pendingMatches(item, formData.ft_amount, date))
      : []
  const similarPending = similarPendingFor(dateChosen ? formData.dt_date : null)

  useEffect(() => {
    setDuplicates([])
    let cancelled = false
    const timer = setTimeout(() => {
      findPossibleDuplicates(supabase, {
        idFamily,
        idType: formData.id_type,
        amount: formData.ft_amount,
        date: formData.dt_date,
        dateChosen,
      })
        .then((found) => {
          if (!cancelled) setDuplicates(found)
        })
        .catch((error) => console.warn('No se pudieron buscar duplicados:', error))
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [idFamily, formData.id_type, formData.ft_amount, formData.dt_date, dateChosen])

  // Rellenar importe, fecha y nombre cuando vienen de un gasto pendiente
  useEffect(() => {
    if (!initialValues) return
    const [year, month] = initialValues.date.split('-')
    setFormData((prev) => ({
      ...prev,
      ft_amount: initialValues.amount,
      dt_date: initialValues.date,
      ds_month_declared: `${month}-${year}`,
      ds_comments: initialValues.comments ?? null,
      ...(initialValues.categoryId ? { id_category: initialValues.categoryId, id_subcategory: initialValues.subcategoryId ?? null } : {}),
      ...(initialValues.budgetTypeId ? { id_budget_type: initialValues.budgetTypeId, id_budget_subtype: initialValues.budgetSubtypeId ?? null } : {}),
    }))
    setAmountInputValue(initialValues.amount ? String(initialValues.amount) : '')
    setPlace(initialValues.place ?? null)
  }, [initialValues?.amount, initialValues?.date, initialValues?.comments, initialValues?.place?.latitude, initialValues?.place?.longitude, initialValues?.recurringId, initialValues?.categoryId, initialValues?.budgetTypeId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Personas afectadas que vienen de un gasto recurrente o de la tarjeta del pago (se aplican cuando ya se han cargado los miembros de la familia)
  useEffect(() => {
    const ids = initialValues?.userIds
    if (!ids || ids.length === 0 || familyMembers.length === 0) return
    const valid = ids.filter((id) => familyMembers.some((member) => member.id_user === id))
    if (valid.length > 0) setFormData((prev) => ({ ...prev, selectedUsers: valid }))
  }, [familyMembers, initialValues?.recurringId, initialValues?.userIds?.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cargar tipo de transacción, categorías, tags y miembros de la familia al montar
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoadingCategories(true)
        setLoadingTags(true)
        setLoadingFamilyMembers(true)

        // Obtener ID del tipo de transacción
        const typeId = await getTransactionTypeId(supabase, transactionType)
        if (!typeId) {
          setErrors({ general: 'No se pudo encontrar el tipo de transacción' })
          return
        }

        setFormData((prev) => ({ ...prev, id_type: typeId }))

        // Cargar categorías filtradas por tipo y familia
        const categoriesData = await getCategoriesByType(
          supabase,
          idFamily,
          transactionType
        )
        setCategories(categoriesData)

        // Cargar tags de la familia
        const tagsData = await getTagsByFamily(supabase, idFamily)
        setTags(tagsData)

        const [budgetTypesData, budgetDefaultsData, versionsData] = await Promise.all([
          getBudgetTypes(supabase, idFamily),
          getSubcategoryBudgetDefaults(supabase, idFamily),
          getUserBudgetHistory(supabase, idFamily),
        ])
        setBudgetTypes(budgetTypesData)
        setBudgetVersions(versionsData)
        setBudgetSubtypes((await getBudgetSubtypes(supabase, idFamily)).subtypes)
        setBudgetDefaults(budgetDefaultsData)

        // Cargar miembros de la familia
        const membersData = await getFamilyMembers(supabase, idFamily)
        setFamilyMembers(membersData)

        // Seleccionar el usuario logueado por defecto
        if (membersData.length > 0) {
          const loggedInUser = membersData.find(m => m.id_user === idUser) || membersData[0]
          setFormData((prev) => ({
            ...prev,
            selectedUsers: [loggedInUser.id_user],
          }))
        }
      } catch (err) {
        console.error('Error al cargar datos iniciales:', err)
        setErrors({
          general: err instanceof Error ? err.message : 'Error al cargar datos',
        })
      } finally {
        setLoadingCategories(false)
        setLoadingTags(false)
        setLoadingFamilyMembers(false)
      }
    }

    loadInitialData()
  }, [transactionType, idFamily, idUser])

  // Cargar subcategorías cuando se selecciona una categoría (income opcional)
  useEffect(() => {
    const loadSubcategories = async () => {
      if (!formData.id_category) {
        setSubcategories([])
        setFormData((prev) => ({ ...prev, id_subcategory: null }))
        return
      }

      try {
        setLoadingSubcategories(true)
        const subcategoriesData = await getSubcategoriesByCategory(
          supabase,
          formData.id_category
        )
        setSubcategories(subcategoriesData)
        // Resetear subcategoría seleccionada si no está en la nueva lista
        if (
          formData.id_subcategory &&
          !subcategoriesData.some(
            (s) => s.id_subcategory === formData.id_subcategory
          )
        ) {
          setFormData((prev) => ({ ...prev, id_subcategory: null }))
        }
      } catch (err) {
        console.error('Error al cargar subcategorías:', err)
        setErrors({
          subcategories: err instanceof Error ? err.message : 'Error al cargar subverticales',
        })
      } finally {
        setLoadingSubcategories(false)
      }
    }

    loadSubcategories()
  }, [formData.id_category, formData.id_subcategory, transactionType])

  const getUsersToAssociate = () =>
    familyMembers.length > 1
      ? formData.selectedUsers
      : [familyMembers[0]?.id_user].filter((id): id is string => Boolean(id))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void submit(false)
  }

  const submit = async (duplicatesReviewed: boolean) => {
    setDialogMatches(null)

    // Validar formulario (solo requerir usuarios si hay más de uno en la familia)
    const requireUsers = familyMembers.length > 1
    const validationErrors = validateTransactionForm(formData, requireUsers)
    const usersToAssociate = getUsersToAssociate()

    // Toda transacción tiene que ir a un presupuesto, salvo que la persona aún no tenga ninguno creado
    const needsBudget = usersHaveBudgets(budgetVersions, usersToAssociate)

    if (transactionType === 'Expense' && needsBudget && !formData.id_budget_type) {
      validationErrors.id_budget_type = 'Selecciona una partida de presupuesto'
    }

    if (transactionType === 'Income' && !allocationIsValid(incomeAllocation, formData.ft_amount)) {
      validationErrors.incomeAllocation = 'El reparto entre partidas supera el importe del ingreso'
    } else if (transactionType === 'Income' && needsBudget && incomeAllocation === null && formData.ds_month_declared) {
      let month = ''
      try {
        month = convertMonthYearToDBFormat(formData.ds_month_declared)
      } catch {
        month = ''
      }
      if (month && incomeHasNoDefaultBudget({ amount: Math.max(formData.ft_amount, 0.01), userIds: usersToAssociate, month, versions: budgetVersions, budgetTypes })) {
        validationErrors.incomeAllocation =
          'Ese mes no hay presupuesto vigente: desglosa el ingreso entre partidas o márcalo como ahorro'
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setLoading(true)
    setErrors({})

    if (!duplicatesReviewed) {
      // Si la comprobación falla o tarda, se guarda igual: el aviso nunca debe impedir crear un gasto
      const found = await Promise.race([
        findPossibleDuplicates(supabase, {
          idFamily,
          idType: formData.id_type,
          amount: formData.ft_amount,
          date: formData.dt_date,
          dateChosen: true,
        }).catch(() => [] as PossibleDuplicate[]),
        new Promise<PossibleDuplicate[]>((resolve) => setTimeout(() => resolve([]), 4000)),
      ])
      const pending = similarPendingFor(formData.dt_date)
      if (found.length > 0 || pending.length > 0) {
        setDialogMatches({ duplicates: found, pending })
        setLoading(false)
        return
      }
    }

    try {
      // Asegurar que el valor se redondee correctamente a 2 decimales antes de enviar
      // Usar una función robusta para evitar problemas de precisión de punto flotante
      const roundToTwoDecimals = (num: number): number => {
        // Multiplicar por 100, redondear, y dividir por 100
        // Esto evita problemas de precisión de punto flotante
        return Math.round((num + Number.EPSILON) * 100) / 100
      }
      const amountToSend = roundToTwoDecimals(formData.ft_amount)

      // Si se pide repetir el gasto, se crea antes la regla para poder enlazar este primer gasto con ella
      let newRecurringId: string | null = null
      if (repeatAvailable && repeatEnabled) {
        const day = repeatDay ?? Number(formData.dt_date.slice(8, 10))
        const rule = { dt_start: startDateFor(formData.dt_date.slice(0, 7), day), nu_day_of_month: day, nu_every_months: repeatEvery }
        const today = getTodayISOString()
        // Este gasto ya es el cobro de su fecha: el siguiente es el primero posterior a esa fecha (y nunca en el pasado)
        const dtNext = nextOccurrenceAfter(rule, formData.dt_date >= today ? formData.dt_date : addDaysTo(today, -1))
        const categoryName = categories.find((c) => c.id_category === formData.id_category)?.ds_category
        const subcategoryName = subcategories.find((sc) => sc.id_subcategory === formData.id_subcategory)?.ds_subcategory
        newRecurringId = crypto.randomUUID()
        await createRecurringExpense(supabase, {
          id_recurring_expense: newRecurringId,
          id_family: idFamily,
          id_user_creator: idUser,
          ds_name: (formData.ds_comments?.trim() || subcategoryName || categoryName || 'Gasto recurrente').slice(0, 80),
          ft_amount: amountToSend,
          ...rule,
          dt_next: dtNext,
          id_category: formData.id_category,
          id_subcategory: formData.id_subcategory,
          id_budget_type: formData.id_budget_type,
          id_budget_subtype: formData.id_budget_subtype ?? null,
          ds_user_ids: usersToAssociate.length > 0 ? usersToAssociate : [idUser],
          is_active: true,
        })
      }

      let created
      try {
      created = await createTransaction(
        supabase,
        {
          id_type: formData.id_type,
          id_category: formData.id_category,
          id_subcategory: formData.id_subcategory,
          ft_amount: amountToSend,
          dt_date: formData.dt_date,
          ds_comments: formData.ds_comments || null,
          id_family: idFamily,
          id_user_creator: idUser,
          id_budget_type: transactionType === 'Expense' ? formData.id_budget_type : null,
          // Lugar (solo se envía si hay: así funciona también antes de ejecutar la migración)
          ...(place ? placeToTransactionFields(place) : {}),
          ...(initialValues?.recurringId || newRecurringId ? { id_recurring_expense: initialValues?.recurringId || newRecurringId } : {}),
          // Solo se envía si hay subpartida: así funciona también antes de ejecutar la migración
          ...(transactionType === 'Expense' && formData.id_budget_subtype
            ? { id_budget_subtype: formData.id_budget_subtype }
            : {}),
        },
        formData.ds_month_declared,
        formData.id_tag || undefined,
        usersToAssociate.length > 0 ? usersToAssociate : undefined
      )
      } catch (transactionError) {
        // Sin gasto no tiene sentido dejar la regla huérfana
        if (newRecurringId) await deleteRecurringExpense(supabase, newRecurringId).catch(() => undefined)
        throw transactionError
      }
      trackTestTransaction(created.id_transaction)
      await onCreated?.(created.id_transaction)
      if (transactionType === 'Expense') checkBudgetAlerts(idFamily)

      // Reparto personalizado del ingreso entre partidas (si no se toca, se calcula con el presupuesto y no se guarda)
      if (transactionType === 'Income' && incomeAllocation !== null) {
        try {
          await replaceIncomeAllocations(supabase, {
            idFamily,
            idTransaction: created.id_transaction,
            rows: incomeAllocation,
          })
        } catch (allocationError) {
          console.error('Error al guardar el reparto del ingreso:', allocationError)
          throw new Error(
            'El ingreso se ha creado, pero no se pudo guardar el reparto entre partidas (¿falta ejecutar la migración 20261026130000?). Edítalo para repartirlo.'
          )
        }
      }

      if (gastro.enabled) {
        try {
          await gastro.persist({ id: created.id_transaction, date: formData.dt_date, amount: amountToSend, place })
        } catch (gastroError) {
          console.error('Error al relacionar el gasto con Gastro:', gastroError)
          throw new Error('El gasto se ha creado, pero no se pudo relacionar con Gastro. No lo guardes otra vez: edítalo para relacionarlo.')
        }
      }

      // Resetear formulario - mantener usuario logueado seleccionado
      const loggedInUser = familyMembers.find(m => m.id_user === idUser) || familyMembers[0]
      const initialSelectedUsers = loggedInUser ? [loggedInUser.id_user] : []
      
      setFormData({
        id_type: formData.id_type, // Mantener el tipo
        id_category: null,
        id_subcategory: null,
        ft_amount: 0,
        dt_date: getTodayISOString(),
        ds_month_declared: getCurrentMonthYear(),
        id_tag: null,
        id_budget_type: null,
        id_budget_subtype: null,
        selectedUsers: initialSelectedUsers,
        ds_comments: null,
      })
      setDateChosen(false)
      setAmountInputValue('')
      setPlace(null)
      setRepeatEnabled(false)
      setRepeatEvery(1)
      setRepeatDay(null)
      setIncomeAllocation(null)
      setSubcategories([])
      setErrors({})

      if (submitModeRef.current === 'saveAndNew') {
        submitModeRef.current = 'save'
        // El formulario ya está reseteado, simplemente nos quedamos abiertos
        onSavedAndNew?.()
      } else {
        onSuccess?.()
      }
    } catch (err) {
      console.error('Error al crear transacción:', err)
      setErrors({
        general: err instanceof Error ? err.message : 'Error al crear la transacción',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleCategoryCreated = (newCategory: Category) => {
    setCategories((prev) => [...prev, newCategory])
    setFormData((prev) => ({ ...prev, id_category: newCategory.id_category }))
    // Sus subverticales pueden venir ya relacionadas con una partida: así se propone al elegirlas
    getSubcategoryBudgetDefaults(supabase, idFamily)
      .then(setBudgetDefaults)
      .catch((err) => console.warn('No se pudieron actualizar las relaciones:', err))
  }

  const handleSubcategoryCreated = (newSubcategory: Subcategory) => {
    setSubcategories((prev) => [...prev, newSubcategory])
    setFormData((prev) => ({
      ...prev,
      id_subcategory: newSubcategory.id_subcategory,
    }))
  }

  const handleTagCreated = (newTag: Tag) => {
    setTags((prev) => [...prev, newTag])
    setFormData((prev) => ({ ...prev, id_tag: newTag.id_tag }))
  }

  // Solo en gastos nuevos que no vienen ya de un recurrente
  const repeatAvailable = transactionType === 'Expense' && !initialValues?.recurringId

  const selectedCategory = categories.find(
    (c) => c.id_category === formData.id_category
  )

  const habitIsActive = (habit: HabitualExpense) =>
    formData.id_category === habit.idCategory && (formData.id_subcategory || null) === habit.idSubcategory

  const applyHabit = (habit: HabitualExpense) => {
    const recommendedPlace = habit.place
      ? {
          latitude: habit.place.latitude,
          longitude: habit.place.longitude,
          name: habit.place.name,
          address: habit.place.address,
          placeId: habit.place.placeId,
        }
      : null
    if (habitIsActive(habit)) {
      setFormData((prev) => ({
        ...prev,
        id_category: null,
        id_subcategory: null,
        id_budget_type: transactionType === 'Expense' ? null : prev.id_budget_type,
        id_budget_subtype: transactionType === 'Expense' ? null : prev.id_budget_subtype,
      }))
      if (recommendedPlace && place && placesMatch(place, recommendedPlace)) setPlace(null)
      return
    }
    const previous = habitualExpenses.find(habitIsActive)
    const placeWasRecommendation = !place || Boolean(previous?.place && placesMatch(place, previous.place))
    const budgetDefault = budgetDefaults.find((item) => item.id_subcategory === habit.idSubcategory)
    setFormData((prev) => ({
      ...prev,
      id_category: habit.idCategory,
      id_subcategory: habit.idSubcategory,
      id_budget_type: budgetDefault?.id_budget_type || prev.id_budget_type,
      id_budget_subtype: budgetDefault?.id_budget_type ? null : prev.id_budget_subtype,
    }))
    if (recommendedPlace && placeWasRecommendation) setPlace(recommendedPlace)
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        {errors.general && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4">
            <p className="text-sm font-semibold text-red-800">{errors.general}</p>
          </div>
        )}

        {/* Personas afectadas primero - solo si hay más de uno */}
        {familyMembers.length > 1 && (
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700">
              Personas afectadas * {loadingFamilyMembers && <span className="text-gray-400 font-normal">(Cargando...)</span>}
            </label>
            <div className="rounded-lg bg-[#90EBD6]/10 border border-[#90EBD6]/30 p-3 mb-2">
              <p className="text-xs text-gray-600">
                💡 <strong>Transacciones compartidas:</strong> Si seleccionas varias personas, el importe se dividirá automáticamente a partes iguales entre todas.
              </p>
            </div>
            <div className="space-y-2">
              {familyMembers.map((member) => {
                const isSelected = formData.selectedUsers.includes(member.id_user)
                return (
                  <button
                    key={member.id_user}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setFormData((prev) => ({
                          ...prev,
                          selectedUsers: prev.selectedUsers.filter(
                            (id) => id !== member.id_user
                          ),
                        }))
                      } else {
                        setFormData((prev) => ({
                          ...prev,
                          selectedUsers: [...prev.selectedUsers, member.id_user],
                        }))
                      }
                    }}
                    disabled={loadingFamilyMembers || loading}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all duration-200 text-left ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                        : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <div className={`flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500'
                        : 'border-gray-300 bg-white'
                    }`}>
                      {isSelected && (
                        <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-1">
                      <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <span className="font-medium">{member.ds_user || member.ds_email}</span>
                    </div>
                  </button>
                )
              })}
            </div>
            {errors.selectedUsers && (
              <p className="mt-1 text-sm text-red-600 font-medium">{errors.selectedUsers}</p>
            )}
            {formData.selectedUsers.length === 0 && (
              <p className="text-xs text-gray-500">
                Debe seleccionar al menos una persona
              </p>
            )}
          </div>
        )}

        {transactionType === 'Expense' && onUsePending && (
          <PendingPicker
            items={pendingItems}
            activeId={activePendingId}
            amount={formData.ft_amount}
            date={dateChosen ? formData.dt_date : null}
            disabled={loading}
            onUse={(item) => onUsePending(item)}
            onClear={() => onUsePending(null)}
          />
        )}

        {/* Campo de importe destacado */}
        <div className="space-y-2" data-tour="importe">
          <label
            htmlFor="amount"
            className="block text-sm font-semibold text-gray-700"
          >
            Importe *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <span className="text-gray-500 text-xl font-semibold">€</span>
            </div>
            <input
              type="text"
              id="amount"
              inputMode="decimal"
              value={amountInputValue}
              onChange={(e) => {
                const inputValue = e.target.value
                const cleanedValue = inputValue.replace(/[^0-9.,]/g, '')
                const dotCount = (cleanedValue.match(/\./g) || []).length
                const commaCount = (cleanedValue.match(/,/g) || []).length
                
                if (dotCount > 1 || commaCount > 1 || (dotCount > 0 && commaCount > 0)) {
                  return
                }
                
                setAmountInputValue(cleanedValue)
                const normalizedValue = cleanedValue.replace(',', '.')
                
                if (cleanedValue === '' || normalizedValue === '.') {
                  setFormData((prev) => ({
                    ...prev,
                    ft_amount: 0,
                  }))
                  return
                }
                
                const numValue = parseFloat(normalizedValue)
                if (!isNaN(numValue) && numValue >= 0) {
                  setFormData((prev) => ({
                    ...prev,
                    ft_amount: numValue,
                  }))
                }
              }}
              onBlur={(e) => {
                const inputValue = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.')
                
                if (inputValue === '' || inputValue === '.') {
                  setFormData((prev) => ({
                    ...prev,
                    ft_amount: 0,
                  }))
                  setAmountInputValue('')
                  return
                }
                
                const numValue = parseFloat(inputValue)
                if (!isNaN(numValue) && numValue >= 0) {
                  const roundedValue = Math.round((numValue + Number.EPSILON) * 100) / 100
                  setFormData((prev) => ({
                    ...prev,
                    ft_amount: roundedValue,
                  }))
                  setAmountInputValue(roundedValue.toString())
                }
              }}
              disabled={loading}
              className="block w-full pl-12 pr-4 py-4 text-2xl font-bold border-2 border-gray-200 rounded-xl bg-gray-50 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:bg-white transition-all duration-200 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
              placeholder="0.00"
              required
            />
          </div>
          {errors.ft_amount && (
            <p className="mt-1 text-sm text-red-600 font-medium">{errors.ft_amount}</p>
          )}
        </div>

        {transactionType === 'Expense' && habitualExpenses.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-gray-700">Gastos habituales</p>
            <p className="text-xs text-gray-500">Los gastos que más repites, tengan sitio o no. Puedes quitar el sitio o buscar otro.</p>
            <div className="flex flex-wrap gap-2">
              {habitualExpenses.map((habit) => {
                const active = habitIsActive(habit)
                return (
                  <button
                    key={habit.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyHabit(habit)}
                    disabled={loading}
                    title={habit.place ? `${habit.subcategoryName} · ${habit.categoryName} · ${habit.place.name}` : `${habit.subcategoryName} · ${habit.categoryName}`}
                    className={`max-w-full truncate rounded-full border px-3 py-1.5 text-left text-xs font-medium disabled:opacity-50 ${
                      active
                        ? 'border-indigo-700 bg-indigo-600 text-white'
                        : 'border-gray-200 bg-white text-gray-800 hover:border-indigo-200 hover:bg-indigo-50'
                    }`}
                  >
                    {habit.subcategoryName || habit.categoryName}
                    <span className={active ? 'font-normal text-white/80' : 'font-normal text-gray-500'}>
                      {habit.subcategoryName ? ` · ${habit.categoryName}` : ''}
                      {` · ${habit.visits} veces`}
                      {habit.place ? ` · ${habit.place.name}` : ''}
                      {active ? ' · Deshacer' : ''}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Categoría con icono */}
        <div className="space-y-2" data-tour="vertical">
          <label
            htmlFor="category"
            className="flex items-center gap-2 text-sm font-semibold text-gray-700"
          >
            Vertical *
            <HelpTooltip content="Puedes crear más desde aquí o desde configuración y ordenarlas a tu gusto." />
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
              <svg className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
            </div>
            <select
              id="category"
              value={formData.id_category || ''}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  id_category: e.target.value || null,
                  id_subcategory: null,
                  id_budget_type: transactionType === 'Expense' ? null : prev.id_budget_type,
                  id_budget_subtype: transactionType === 'Expense' ? null : prev.id_budget_subtype,
                }))
              }
              disabled={loadingCategories || loading}
              className="block w-full pl-10 sm:pl-12 pr-20 sm:pr-24 py-3 sm:py-3.5 text-sm sm:text-base border border-gray-200 rounded-xl bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 appearance-none"
            >
              <option value="">Vertical</option>
              {categories.map((category) => (
                <option key={category.id_category} value={category.id_category}>
                  {category.ds_category}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center pr-2">
              <button
                type="button"
                onClick={() => setShowCategoryModal(true)}
                disabled={loadingCategories || loading}
                className="px-2 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 active:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-200"
              >
                + Nueva
              </button>
            </div>
          </div>
          {errors.id_category && (
            <p className="mt-1 text-sm text-red-600 font-medium">{errors.id_category}</p>
          )}
        </div>

        {formData.id_category && (
          <div className="space-y-2" data-tour="subvertical">
            <label
              htmlFor="subcategory"
              className="flex items-center gap-2 text-sm font-semibold text-gray-700"
            >
              Subvertical {loadingSubcategories && <span className="text-gray-400 font-normal">(Cargando...)</span>}
              <HelpTooltip content="Puedes crear más desde aquí o desde configuración y ordenarlas a tu gusto." />
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
                <svg className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <select
                id="subcategory"
                value={formData.id_subcategory || ''}
                onChange={(e) => {
                  const idSubcategory = e.target.value || null
                  const budgetDefault = idSubcategory
                    ? budgetDefaults.find(
                        (item) => item.id_subcategory === idSubcategory
                      )
                    : null
                  setFormData((prev) => ({
                    ...prev,
                    id_subcategory: idSubcategory,
                    id_budget_type:
                      budgetDefault?.id_budget_type || prev.id_budget_type,
                    id_budget_subtype: budgetDefault?.id_budget_type ? null : prev.id_budget_subtype,
                  }))
                }}
                disabled={loadingSubcategories || loading}
                className="block w-full pl-10 sm:pl-12 pr-20 sm:pr-24 py-3 sm:py-3.5 text-sm sm:text-base border border-gray-200 rounded-xl bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 appearance-none"
              >
                <option value="">Subvertical</option>
                {subcategories.map((subcategory) => (
                  <option
                    key={subcategory.id_subcategory}
                    value={subcategory.id_subcategory}
                  >
                    {subcategory.ds_subcategory}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                <button
                  type="button"
                  onClick={() => setShowSubcategoryModal(true)}
                  disabled={loadingSubcategories || loading || !formData.id_category}
                  className="px-2 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 active:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-200"
                >
                  + Nueva
                </button>
              </div>
            </div>
            {errors.id_subcategory && (
              <p className="mt-1 text-sm text-red-600 font-medium">{errors.id_subcategory}</p>
            )}
          </div>
        )}

        {transactionType === 'Expense' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label
                htmlFor="budgetType"
                className="block text-sm font-semibold text-gray-700"
              >
                Partida de presupuesto *
              </label>
              <select
                id="budgetType"
                value={formData.id_budget_type || ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    id_budget_type: e.target.value || null,
                    id_budget_subtype: null,
                  }))
                }
                disabled={loading}
                className="block w-full px-4 py-3.5 text-sm sm:text-base border border-gray-200 rounded-xl bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
              >
                <option value="">Selecciona partida</option>
                {budgetTypes
                  .filter((budgetType) => budgetType.id_budget_type === formData.id_budget_type || budgetTypesForUsers([budgetType], formData.selectedUsers).length > 0)
                  .map((budgetType) => (
                  <option key={budgetType.id_budget_type} value={budgetType.id_budget_type}>
                    {budgetType.ds_budget_type}
                  </option>
                ))}
              </select>
              {errors.id_budget_type && (
                <p className="mt-1 text-sm text-red-600 font-medium">{errors.id_budget_type}</p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="budgetSubtype"
                className="block text-sm font-semibold text-gray-700"
              >
                Subpartida
              </label>
              <select
                id="budgetSubtype"
                value={formData.id_budget_subtype || ''}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, id_budget_subtype: e.target.value || null }))
                }
                disabled={
                  loading ||
                  !formData.id_budget_type ||
                  !budgetSubtypes.some((sub) => sub.id_budget_type === formData.id_budget_type)
                }
                className="block w-full px-4 py-3.5 text-sm sm:text-base border border-gray-200 rounded-xl bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
              >
                <option value="">
                  {!formData.id_budget_type
                    ? 'Elige antes la partida'
                    : budgetSubtypes.some((sub) => sub.id_budget_type === formData.id_budget_type)
                      ? 'Sin subpartida'
                      : 'Esta partida no tiene subpartidas'}
                </option>
                {budgetSubtypes
                  .filter((sub) => sub.id_budget_type === formData.id_budget_type)
                  .map((sub) => (
                    <option key={sub.id_budget_subtype} value={sub.id_budget_subtype}>
                      {sub.ds_budget_subtype}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}

        {transactionType === 'Income' && (
          <>
            <IncomeAllocationEditor
              idFamily={idFamily}
              amount={formData.ft_amount}
              userIds={getUsersToAssociate()}
              monthDeclared={formData.ds_month_declared}
              value={incomeAllocation}
              onChange={setIncomeAllocation}
              disabled={loading}
            />
            {errors.incomeAllocation && (
              <p className="text-sm font-medium text-red-600">{errors.incomeAllocation}</p>
            )}
          </>
        )}

        {/* Grid para fecha y mes declarado */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>div]:min-w-0">
          <div className="space-y-2">
            <label
              htmlFor="date"
              className="block text-sm font-semibold text-gray-700"
            >
              Fecha *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <input
                type="date"
                id="date"
                value={formData.dt_date}
                onChange={(e) => {
                  setDateChosen(true)
                  setFormData((prev) => ({ ...prev, dt_date: e.target.value }))
                }}
                disabled={loading}
                className="block w-full min-w-0 max-w-full appearance-none pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
                required
              />
            </div>
            {errors.dt_date && (
              <p className="mt-1 text-sm text-red-600 font-medium">{errors.dt_date}</p>
            )}
          </div>

          <div className="space-y-2" data-tour="mes-declarado">
            <label
              htmlFor="monthDeclared"
              className="flex items-center gap-2 text-sm font-semibold text-gray-700"
            >
              Mes Declarado *
              <HelpTooltip content="El mes en el que cuenta el movimiento, aunque lo pagues o cobres otro día. Si cobras la nómina el 30 de enero para vivir en febrero, pon febrero." />
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <input
                type="text"
                id="monthDeclared"
                value={formData.ds_month_declared}
                onChange={(e) => {
                  const value = e.target.value
                  if (value === '' || /^\d{0,2}-?\d{0,4}$/.test(value.replace(/-/g, ''))) {
                    let formatted = value.replace(/-/g, '')
                    if (formatted.length > 2) {
                      formatted = formatted.slice(0, 2) + '-' + formatted.slice(2, 6)
                    }
                    setFormData((prev) => ({ ...prev, ds_month_declared: formatted }))
                  }
                }}
                disabled={loading}
                className="block w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
                placeholder="01-2024"
                maxLength={7}
                required
              />
            </div>
            <p className="text-xs text-gray-500">
              El mes en el que cuenta, con el formato MM-AAAA.
            </p>
            {errors.ds_month_declared && (
              <p className="mt-1 text-sm text-red-600 font-medium">{errors.ds_month_declared}</p>
            )}
          </div>
        </div>

        <div data-tour="tag">
          <label
            htmlFor="tag"
            className="flex items-center gap-2 text-sm font-medium text-gray-700"
          >
            Tag {loadingTags && '(Cargando...)'}
            <HelpTooltip content="Agrupa gastos para luego poder analizarlos (un viaje, todas las bodas de tus amigos, etc)." />
          </label>
          <div className="mt-1 flex gap-2">
            <TagPicker
              id="tag"
              tags={tags}
              value={formData.id_tag || null}
              onChange={(idTag) => setFormData((prev) => ({ ...prev, id_tag: idTag }))}
              onTagUpdated={(updated) => setTags((prev) => prev.map((tag) => (tag.id_tag === updated.id_tag ? updated : tag)))}
              disabled={loadingTags || loading}
            />
            <button
              type="button"
              onClick={() => setShowTagModal(true)}
              disabled={loadingTags || loading}
              className="rounded-md border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 active:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 touch-manipulation min-h-[44px] flex items-center justify-center"
            >
              + Nueva
            </button>
          </div>
          {errors.id_tag && (
            <p className="mt-1 text-sm text-red-600">{errors.id_tag}</p>
          )}
        </div>


        {/* Repetir el gasto */}
        {repeatAvailable && (
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-gray-700">🔁 Repetir este gasto</span>
                <span className="mt-0.5 block text-xs text-gray-500">
                  Suscripciones, alquiler, seguros… Cuando toque, te llegará como gasto pendiente para que lo completes.
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={repeatEnabled}
                onClick={() => setRepeatEnabled((value) => !value)}
                disabled={loading}
                className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${repeatEnabled ? 'bg-teal-500' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${repeatEnabled ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </label>
            {repeatEnabled && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-gray-600">Se repite</span>
                    <select
                      value={repeatEvery}
                      onChange={(e) => setRepeatEvery(Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
                    >
                      {EVERY_MONTHS_OPTIONS.map((months) => (
                        <option key={months} value={months}>
                          {months === 1 ? 'Cada mes' : months === 12 ? 'Cada año' : `Cada ${months} meses`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-gray-600">Día del mes</span>
                    <select
                      value={repeatDay ?? Number(formData.dt_date.slice(8, 10))}
                      onChange={(e) => setRepeatDay(Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
                    >
                      {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
                        <option key={day} value={day}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="text-xs text-gray-500">
                  Se cobrará {describeSchedule({ nu_day_of_month: repeatDay ?? Number(formData.dt_date.slice(8, 10)), nu_every_months: repeatEvery })}. Podrás cambiarlo o pausarlo en
                  Configuración → Recurrentes.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Lugar */}
        <div data-tour="lugar">
          <PlacePicker
            value={place}
            onChange={setPlace}
            disabled={loading}
            usualPlaces={usualPlaces.places}
            usualScope={usualPlaces.scope}
            knownPlaces={usualPlaces.knownPlaces}
          />
        </div>

        <GastroLinkField gastro={gastro} placeName={place?.name} disabled={loading} />

        {/* Comentarios */}
        <div className="space-y-2">
          <label
            htmlFor="comments"
            className="block text-sm font-semibold text-gray-700"
          >
            Comentarios
          </label>
          <div className="relative">
            <div className="absolute top-3 left-4 pointer-events-none">
              <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </div>
            <textarea
              id="comments"
              value={formData.ds_comments || ''}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  ds_comments: e.target.value || null,
                }))
              }
              disabled={loading}
              rows={3}
              className="block w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 shadow-sm hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 resize-none"
              placeholder="Notas adicionales sobre esta transacción..."
            />
          </div>
        </div>

        {/* Posibles duplicados: lo último que se ve antes de guardar */}
        {(duplicates.length > 0 || similarPending.length > 0) && (
          <DuplicateNotice
            duplicates={duplicates}
            pendingMatches={similarPending}
            familyMembers={familyMembers}
            disabled={loading}
            onUsePending={onUsePending}
            onDiscardPending={activePendingId ? onDiscardPending : undefined}
          />
        )}

        {/* Botones de acción */}
        <div data-tour="guardar" className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-gray-200">
          <button
            type="submit"
            onClick={() => { submitModeRef.current = 'saveAndNew' }}
            disabled={loading || loadingCategories}
            className="flex-1 px-6 py-3 text-base font-semibold text-amber-700 bg-amber-100 rounded-full ring-2 ring-amber-200 hover:bg-amber-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            {loading && submitModeRef.current === 'saveAndNew' ? 'Guardando...' : 'Guardar y crear otra'}
          </button>
          <button
            type="submit"
            onClick={() => { submitModeRef.current = 'save' }}
            disabled={loading || loadingCategories}
            className="flex-1 px-6 py-3 text-base font-semibold text-blue-700 bg-blue-100 rounded-full ring-2 ring-blue-200 hover:bg-blue-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            {loading && submitModeRef.current === 'save' ? 'Guardando...' : 'Guardar y salir'}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="flex-1 px-6 py-3 text-base font-medium text-gray-500 bg-gray-100 rounded-full hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      {dialogMatches && (
        <DuplicateDialog
          duplicates={dialogMatches.duplicates}
          pendingMatches={dialogMatches.pending}
          familyMembers={familyMembers}
          onReview={() => setDialogMatches(null)}
          onCreateAnyway={() => void submit(true)}
          onUsePending={onUsePending}
          onDiscardPending={activePendingId ? onDiscardPending : undefined}
        />
      )}

      <CategoryModal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        onCategoryCreated={handleCategoryCreated}
        idFamily={idFamily}
        transactionType={transactionType}
      />

      <SubcategoryModal
        isOpen={showSubcategoryModal}
        onClose={() => setShowSubcategoryModal(false)}
        onSubcategoryCreated={handleSubcategoryCreated}
        idCategory={formData.id_category!}
        categoryName={selectedCategory?.ds_category || 'Vertical'}
      />

      <TagModal
        isOpen={showTagModal}
        onClose={() => setShowTagModal(false)}
        onTagCreated={handleTagCreated}
        idFamily={idFamily}
      />
    </>
  )
}

