import { getContext } from 'svelte';

export type Locale = 'en' | 'ar';

export const I18N_CONTEXT = Symbol('i18n');

export interface Localization {
	readonly locale: Locale;
	t: (text: string) => string;
	formatCurrency: (amount: number) => string;
}

const arabicTranslations: Record<string, string> = {
	'Financial reports': 'التقارير المالية',
	Monthly: 'شهري',
	Yearly: 'سنوي',
	'Report month': 'شهر التقرير',
	'Report year': 'سنة التقرير',
	'View report': 'عرض التقرير',
	'Total income': 'إجمالي الدخل',
	'Total expenses': 'إجمالي المصروفات',
	'Net balance': 'صافي الرصيد',
	'Cash flow trend': 'اتجاه التدفق النقدي',
	Income: 'الدخل',
	Expenses: 'المصروفات',
	Amount: 'المبلغ',
	'Income vs. expenses': 'الدخل مقابل المصروفات',
	'Monthly income and expense comparison': 'مقارنة الدخل والمصروفات شهريًا',
	'No cash flow to chart for this period.': 'لا توجد حركة نقدية لعرضها خلال هذه الفترة.',
	'Expenses by category': 'المصروفات حسب الفئة',
	'No expenses in this report.': 'لا توجد مصروفات في هذا التقرير.',
	'Report transactions': 'معاملات التقرير',
	transactions: 'معاملة',
	'No transactions found for this period.': 'لم يتم العثور على معاملات خلال هذه الفترة.',
	Overview: 'نظرة عامة',
	'Good to see you': 'سعيدون بعودتك',
	'Here’s where your money stands today.': 'إليك ملخص وضعك المالي اليوم.',
	'Recent transactions': 'أحدث المعاملات',
	total: 'الإجمالي',
	'No transactions yet': 'لا توجد معاملات بعد',
	'Add your first transaction to start tracking.': 'أضف أول معاملة لبدء التتبع.',
	Delete: 'حذف',
	Edit: 'تعديل',
	Cancel: 'إلغاء',
	'Update Transaction': 'تحديث المعاملة',
	'Total Income': 'إجمالي الدخل',
	'Total Expenses': 'إجمالي المصروفات',
	'Net Balance': 'صافي الرصيد',
	'Total Saved': 'إجمالي المدخرات',
	'Add Transaction': 'إضافة معاملة',
	Title: 'العنوان',
	'e.g. Groceries or Freelance': 'مثال: مشتريات أو عمل حر',
	Type: 'النوع',
	Expense: 'مصروف',
	Category: 'الفئة',
	'Food, Bills, Study...': 'طعام، فواتير، دراسة...',
	'Add new category': 'إضافة فئة جديدة',
	'Category name': 'اسم الفئة',
	Date: 'التاريخ',
	'Saving...': 'جارٍ الحفظ...',
	'Save Transaction': 'حفظ المعاملة',
	'Savings Goals': 'أهداف الادخار',
	'Monthly Budgets': 'الميزانيات الشهرية',
	'Set a monthly spending limit for each category.': 'حدد حدًا شهريًا للإنفاق لكل فئة.',
	'Monthly limit': 'الحد الشهري',
	'Save budget': 'حفظ الميزانية',
	'No budgets yet. Add a category limit to track spending.':
		'لا توجد ميزانيات بعد. أضف حدًا لفئة لمتابعة الإنفاق.',
	'Over budget by': 'تجاوزت الميزانية بمقدار',
	'Budget limit reached': 'تم الوصول إلى حد الميزانية',
	'Approaching budget limit': 'اقتربت من حد الميزانية',
	'On track': 'ضمن الحد',
	'Remove budget for': 'إزالة ميزانية',
	'Budget progress for': 'تقدم ميزانية',
	Remove: 'إزالة',
	'Goal name': 'اسم الهدف',
	Target: 'المبلغ المستهدف',
	'Initial saved': 'المبلغ المدخر مبدئيًا',
	'Add Goal': 'إضافة هدف',
	'No savings goals yet. Create one above to track progress.':
		'لا توجد أهداف ادخار بعد. أنشئ هدفًا أعلاه لمتابعة تقدمك.',
	'+ Add amount': '+ إضافة مبلغ',
	Contribute: 'إضافة إلى المدخرات',
	Account: 'الحساب',
	'Profile settings': 'إعدادات الملف الشخصي',
	'← Dashboard': '← لوحة التحكم',
	'Profile updated successfully.': 'تم تحديث الملف الشخصي بنجاح.',
	Name: 'الاسم',
	Email: 'البريد الإلكتروني',
	'Base income': 'الدخل الأساسي',
	'Monthly income day (1–31)': 'يوم الدخل الشهري (1–31)',
	'Save changes': 'حفظ التغييرات',
	'Personal finance, simplified': 'إدارة مالية شخصية ببساطة',
	'Know where every dollar goes.': 'اعرف أين يذهب كل جنيه.',
	'Track spending, build savings, and keep your monthly budget moving in the right direction.':
		'تابع إنفاقك، ونمّ مدخراتك، وحافظ على ميزانيتك الشهرية في المسار الصحيح.',
	'qirshly budget workspace': 'مساحة إدارة ميزانية قرشلي',
	'Welcome back': 'مرحبًا بعودتك',
	'Sign in to qirshly': 'سجّل الدخول إلى قرشلي',
	'Your name': 'اسمك',
	Password: 'كلمة المرور',
	'Sign in': 'تسجيل الدخول',
	"Don't have an account?": 'ليس لديك حساب؟',
	'Sign up': 'إنشاء حساب',
	'Start your qirshly workspace': 'ابدأ مساحتك المالية في قرشلي',
	'Create your account': 'أنشئ حسابك',
	'you@example.com': 'you@example.com',
	'Create account': 'إنشاء الحساب',
	'Already have an account?': 'لديك حساب بالفعل؟',
	Dashboard: 'لوحة التحكم',
	Profile: 'الملف الشخصي',
	Reports: 'التقارير',
	'MONEY, MADE CLEAR': 'أموالك بوضوح',
	'Close navigation menu': 'إغلاق قائمة التنقل',
	'Open navigation menu': 'فتح قائمة التنقل',
	'Main navigation': 'التنقل الرئيسي',
	'Account settings': 'إعدادات الحساب',
	'Sign out': 'تسجيل الخروج',
	'Account navigation': 'التنقل في الحساب',
	'qirshly dashboard': 'لوحة تحكم قرشلي',
	'qirshly home': 'الصفحة الرئيسية لقرشلي',
	'No expenses yet': 'لا توجد مصروفات بعد',
	General: 'عام',
	'Please sign in to add transactions.': 'يرجى تسجيل الدخول لإضافة المعاملات.',
	'Please provide valid transaction details.': 'يرجى إدخال بيانات معاملة صحيحة.',
	'Please sign in to delete transactions.': 'يرجى تسجيل الدخول لحذف المعاملات.',
	'Please sign in to update transactions.': 'يرجى تسجيل الدخول لتحديث المعاملات.',
	'Invalid transaction ID.': 'معرّف المعاملة غير صالح.',
	'Transaction not found.': 'لم يتم العثور على المعاملة.',
	'Please sign in to add savings goals.': 'يرجى تسجيل الدخول لإضافة أهداف ادخار.',
	'Please provide valid savings goal details.': 'يرجى إدخال بيانات هدف ادخار صحيحة.',
	'Please sign in to contribute to savings goals.': 'يرجى تسجيل الدخول للإضافة إلى أهداف الادخار.',
	'Invalid contribution amount.': 'مبلغ الإضافة غير صالح.',
	'Invalid savings goal ID.': 'معرّف هدف الادخار غير صالح.',
	'Please sign in to manage budgets.': 'يرجى تسجيل الدخول لإدارة الميزانيات.',
	'Please provide a valid budget category and monthly limit.':
		'يرجى إدخال فئة وحد شهري صالحين للميزانية.',
	'Invalid budget ID.': 'معرّف الميزانية غير صالح.',
	'Please provide both name and password.': 'يرجى إدخال الاسم وكلمة المرور.',
	'Too many authentication attempts. Please try again later.':
		'عدد محاولات المصادقة كبير جدًا. يرجى المحاولة لاحقًا.',
	'Invalid name or password.': 'الاسم أو كلمة المرور غير صحيحة.',
	'Name is required.': 'الاسم مطلوب.',
	'Please provide a valid email address.': 'يرجى إدخال عنوان بريد إلكتروني صالح.',
	'Base income must be a positive number.': 'يجب أن يكون الدخل الأساسي رقمًا موجبًا.',
	'Base income must be a non-negative number.': 'يجب ألا يكون الدخل الأساسي رقمًا سالبًا.',
	'Monthly income day must be between 1 and 31.': 'يجب أن يكون يوم الدخل الشهري بين 1 و31.',
	'Email is already registered by another account.': 'هذا البريد الإلكتروني مسجل في حساب آخر.',
	'Name must be at least 2 characters.': 'يجب ألا يقل الاسم عن حرفين.',
	'Password must be at least 6 characters.': 'يجب ألا تقل كلمة المرور عن 6 أحرف.',
	'Name is already taken.': 'هذا الاسم مستخدم بالفعل.',
	'Email is already registered.': 'هذا البريد الإلكتروني مسجل بالفعل.'
};

export const translate = (locale: Locale, text: string): string =>
	locale === 'ar' ? (arabicTranslations[text] ?? text) : text;

export const formatCurrency = (amount: number, locale: Locale): string =>
	new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
		style: 'currency',
		currency: 'EGP',
		currencyDisplay: locale === 'ar' ? 'symbol' : 'narrowSymbol',
		maximumFractionDigits: 2
	}).format(amount);

export const getLocalization = (): Localization => {
	const localization = getContext<Localization | undefined>(I18N_CONTEXT);
	if (!localization) throw new Error('Localization context is unavailable.');
	return localization;
};
