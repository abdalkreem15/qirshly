import { getContext } from 'svelte';

export type Locale = 'en' | 'ar';

export const I18N_CONTEXT = Symbol('i18n');

export const LOCALE_COOKIE_NAME = 'qirshly_locale';

export const isLocale = (value: string | null | undefined): value is Locale =>
	value === 'ar' || value === 'en';

export type TranslationParams = Record<string, string | number>;

export interface Localization {
	readonly locale: Locale;
	t: (text: string, params?: TranslationParams) => string;
	formatCurrency: (amount: number) => string;
}

const arabicTranslations: Record<string, string> = {
	'Financial reports': 'التقارير المالية',
	'Export all transactions': 'تصدير كل المعاملات',
	'Import CSV': 'استيراد CSV',
	'Import transactions': 'استيراد المعاملات',
	'CSV import': 'استيراد CSV',
	'Back to reports': 'العودة إلى التقارير',
	'View reports': 'عرض التقارير',
	'Upload a CSV file exported from qirshly or from your bank. Rows that already exist are skipped so you can import the same file twice safely.':
		'ارفع ملف CSV تم تصديره من قرشلي أو من بنكك. يتم تخطي الصفوف الموجودة مسبقًا حتى تتمكن من استيراد الملف نفسه مرتين بأمان.',
	'CSV file': 'ملف CSV',
	'Columns: date, title, amount, and optional type and category. English and Arabic headers are supported.':
		'الأعمدة: التاريخ والعنوان والمبلغ، والنوع والفئة اختياريان. رؤوس الأعمدة الإنجليزية والعربية مدعومة.',
	'Date format': 'تنسيق التاريخ',
	'Auto-detect (YYYY-MM-DD)': 'اكتشاف تلقائي (YYYY-MM-DD)',
	'Day/Month/Year': 'يوم/شهر/سنة',
	'Month/Day/Year': 'شهر/يوم/سنة',
	'Year/Month/Day': 'سنة/شهر/يوم',
	'Preview only (dry run)': 'معاينة فقط (دون حفظ)',
	'Check the duplicate and invalid counts without saving anything.':
		'تحقق من عدد الصفوف المكررة وغير الصالحة دون حفظ أي شيء.',
	'Import duplicates too': 'استيراد الصفوف المكررة أيضًا',
	'Also import rows that match an existing transaction.':
		'استيراد الصفوف التي تطابق معاملة موجودة أيضًا.',
	'Preview complete': 'اكتملت المعاينة',
	'Import complete': 'اكتمل الاستيراد',
	'Nothing was saved. Run the import again without preview mode to save these rows.':
		'لم يتم حفظ أي شيء. أعد الاستيراد دون وضع المعاينة لحفظ هذه الصفوف.',
	'Your new transactions are now available on the dashboard and reports.':
		'معاملاتك الجديدة متاحة الآن في لوحة التحكم والتقارير.',
	'Rows read': 'الصفوف المقروءة',
	'Would import': 'سيتم استيرادها',
	Imported: 'تم استيرادها',
	'Duplicates skipped': 'الصفوف المكررة التي تم تخطيها',
	'Invalid rows': 'الصفوف غير الصالحة',
	'Duplicate rows': 'الصفوف المكررة',
	Row: 'الصف',
	Reason: 'السبب',
	'Showing the first 20 rows.': 'يتم عرض أول 20 صفًا.',
	'Missing title': 'العنوان مفقود',
	'Title is too long': 'العنوان طويل جدًا',
	'Category is too long': 'اسم الفئة طويل جدًا',
	'Missing date': 'التاريخ مفقود',
	'Invalid date': 'التاريخ غير صالح',
	'Invalid amount': 'المبلغ غير صالح',
	'Invalid type': 'النوع غير صالح',
	'Invalid row': 'صف غير صالح',
	'The CSV file is empty.': 'ملف CSV فارغ.',
	'The CSV file is missing required columns (date, title, amount).':
		'ملف CSV يفتقد الأعمدة المطلوبة (التاريخ، العنوان، المبلغ).',
	'The CSV file could not be read.': 'تعذر قراءة ملف CSV.',
	'CSV file has too many rows. The limit is 5,000.':
		'يحتوي ملف CSV على صفوف كثيرة جدًا. الحد هو 5,000.',
	'Please sign in to import transactions.': 'يرجى تسجيل الدخول لاستيراد المعاملات.',
	'Import file is too large.': 'ملف الاستيراد كبير جدًا.',
	'Choose a CSV file to import.': 'اختر ملف CSV للاستيراد.',
	'Import would exceed the transaction limit. Delete some transactions first.':
		'سيؤدي الاستيراد إلى تجاوز حد المعاملات. احذف بعض المعاملات أولًا.',
	'Quick Actions': 'الإجراءات السريعة',
	'Add Expense': 'إضافة مصروف',
	'Add Income': 'إضافة دخول',
	'View Transactions': 'عرض المعاملات',
	'Manage Budgets': 'إدارة الميزانيات',
	'View Reports': 'عرض التقارير',
	Recurring: 'المعاملات المتكررة',
	'Recurring transactions': 'المعاملات المتكررة',
	'Due recurring transactions are only added after you confirm each occurrence.':
		'لن تتم إضافة المعاملات المستحقة إلا بعد تأكيد كل معاملة.',
	'Add recurring transaction': 'إضافة معاملة متكررة',
	'Create a schedule for bills or income that repeat.': 'أنشئ جدولًا للفواتير أو الدخل الذي يتكرر.',
	'Delete this schedule?': 'هل تريد حذف هذا الجدول؟',
	'Future occurrences will stop. Transactions already recorded are kept.':
		'ستتوقف التكرارات المستقبلية. ستبقى المعاملات المسجلة كما هي.',
	Frequency: 'التكرار',
	'Starts on': 'تبدأ في',
	'Ends on (optional)': 'تنتهي في (اختياري)',
	'Create schedule': 'إنشاء جدول',
	'Your schedules': 'جداولك',
	'No recurring transactions yet.': 'لا توجد معاملات متكررة بعد.',
	'Recurring transaction updated.': 'تم تحديث المعاملة المتكررة.',
	'Cash flow forecast': 'توقع التدفق النقدي',
	'Projected upcoming recurring income and bills for the selected period.':
		'الدخل والفواتير المتكررة المتوقعة خلال الفترة المحددة.',
	'Forecast period': 'فترة التوقع',
	'Next 30 days': 'الـ 30 يومًا القادمة',
	'Next 90 days': 'الـ 90 يومًا القادمة',
	'Next 12 months': 'الـ 12 شهرًا القادمة',
	'Expected income': 'الدخل المتوقع',
	'Expected bills': 'الفواتير المتوقعة',
	'Expected net': 'الصافي المتوقع',
	'Upcoming occurrences': 'المعاملات القادمة',
	'No recurring income or bills fall within this period.':
		'لا يوجد دخل أو فواتير متكررة خلال هذه الفترة.',
	'Add an active recurring schedule or choose a longer period.':
		'أضف جدولًا متكررًا نشطًا أو اختر فترة أطول.',
	'Based on active recurring schedules. Past due occurrences are confirmed separately in your schedules below and are not included until they are recorded.':
		'يعتمد التوقع على الجداول المتكررة النشطة. يتم تأكيد المعاملات المتأخرة بشكل منفصل في جداولك أدناه ولا تُحتسب حتى يتم تسجيلها.',
	'Next occurrence': 'الموعد التالي',
	'Due for confirmation': 'بانتظار التأكيد',
	Upcoming: 'قادمة',
	Paused: 'متوقفة مؤقتًا',
	Completed: 'مكتملة',
	'Record transaction': 'تسجيل المعاملة',
	Pause: 'إيقاف مؤقت',
	Resume: 'استئناف',
	'Delete schedule': 'حذف الجدول',
	Weekly: 'أسبوعي',
	Monthly: 'شهري',
	Yearly: 'سنوي',
	Period: 'الفترة',
	'Report week': 'أسبوع التقرير',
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
	'Weekly income and expense comparison': 'مقارنة الدخل والمصروفات أسبوعيًا',
	'No cash flow to chart for this period.': 'لا توجد حركة نقدية لعرضها خلال هذه الفترة.',
	'Expenses by category': 'المصروفات حسب الفئة',
	'No expenses in this report.': 'لا توجد مصروفات في هذا التقرير.',
	'Report transactions': 'معاملات التقرير',
	transactions: 'معاملة',
	'No transactions found for this period.': 'لم يتم العثور على معاملات خلال هذه الفترة.',
	'Search transactions': 'بحث في المعاملات',
	'Search by title or category': 'ابحث بالعنوان أو الفئة',
	'All types': 'كل الأنواع',
	'All categories': 'كل الفئات',
	'Apply filters': 'تطبيق عوامل التصفية',
	'No transactions match your filters.': 'لا توجد معاملات تطابق عوامل التصفية.',
	Clear: 'مسح',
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
	Receipt: 'الإيصال',
	Optional: 'اختياري',
	'View receipt': 'عرض الإيصال',
	'Remove receipt': 'إزالة الإيصال',
	'Receipt preview': 'معاينة الإيصال',
	'Preparing image…': 'جارٍ تجهيز الصورة…',
	'JPG, PNG, WebP, or GIF up to 1 MB. Large photos are compressed automatically.':
		'JPG أو PNG أو WebP أو GIF بحجم أقصى 1 ميجابايت. يتم ضغط الصور الكبيرة تلقائيًا.',
	'Receipt image is too large. Choose an image under 1 MB.':
		'صورة الإيصال كبيرة جدًا. اختر صورة أقل من 1 ميجابايت.',
	'Receipt must be a JPEG, PNG, WebP, or GIF image.':
		'يجب أن يكون الإيصال صورة JPEG أو PNG أو WebP أو GIF.',
	'Could not read that image. Try a different photo.': 'تعذر قراءة هذه الصورة. جرّب صورة أخرى.',
	'Receipt storage limit reached. Remove some receipts first.':
		'تم الوصول إلى حد تخزين الإيصالات. أزل بعض الإيصالات أولًا.',
	'Could not save the receipt. Please try again.': 'تعذر حفظ الإيصال. يرجى المحاولة مرة أخرى.',
	'Receipt ready. It will be attached when you save.': 'الإيصال جاهز. سيُرفق عند الحفظ.',
	'Receipt will be removed when you save.': 'سيتم حذف الإيصال عند الحفظ.',
	'Saved with receipt attached.': 'تم الحفظ مع إرفاق الإيصال.',
	'Transaction saved.': 'تم حفظ المعاملة.',
	'Receipt removed.': 'تم حذف الإيصال.',
	'Receipt updated.': 'تم تحديث الإيصال.',
	'Receipt attached.': 'تم إرفاق الإيصال.',
	'Total Income': 'إجمالي الدخل',
	'Total Expenses': 'إجمالي المصروفات',
	'Net Balance': 'صافي الرصيد',
	'Remaining Monthly Budget': 'المتبقي من الميزانية الشهرية',
	'View all transactions': 'عرض كل المعاملات',
	'Edit Transaction': 'تعديل المعاملة',
	Close: 'إغلاق',
	'Delete transaction': 'حذف المعاملة',
	'Keep transaction': 'الإبقاء على المعاملة',
	'This permanently deletes the transaction and any attached receipt.':
		'سيؤدي هذا إلى حذف المعاملة وأي إيصال مرفق بها نهائيًا.',
	'Remove this budget?': 'هل تريد إزالة هذه الميزانية؟',
	Keep: 'إبقاء',
	'Financial overview': 'النظرة المالية',
	'New entry': 'قيد جديد',
	'Set a budget': 'حدّد ميزانية',
	'Deleting…': 'جارٍ الحذف…',
	'Add Transaction': 'إضافة معاملة',
	Title: 'العنوان',
	'e.g. Groceries or Freelance': 'مثال: مشتريات أو عمل حر',
	Type: 'النوع',
	Expense: 'مصروف',
	Category: 'الفئة',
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
	'Goal reached': 'تم بلوغ الهدف',
	Withdraw: 'سحب',
	'Withdrawal amount': 'مبلغ السحب',
	'Remove goal': 'حذف الهدف',
	'Are you sure you want to withdraw from this savings goal?':
		'هل أنت متأكد من سحب مبلغ من هدف الادخار هذا؟',
	'Are you sure you want to remove this savings goal?': 'هل أنت متأكد من حذف هدف الادخار هذا؟',
	Account: 'الحساب',
	'Profile settings': 'إعدادات الملف الشخصي',
	'← Dashboard': '← لوحة التحكم',
	'Profile updated successfully.': 'تم تحديث الملف الشخصي بنجاح.',
	Name: 'الاسم',
	Email: 'البريد الإلكتروني',
	'Base income': 'الدخل الأساسي',
	'Monthly income day (1–31)': 'يوم الدخل الشهري (1–31)',
	'Current balance': 'الرصيد الحالي',
	'Base income is added automatically each month on the day you choose.':
		'يُضاف الدخل الأساسي تلقائيًا كل شهر في اليوم الذي تختاره.',
	'Danger zone': 'منطقة الخطر',
	'Deleting your account permanently removes your transactions, receipts, budgets, savings goals, recurring schedules, and all active sessions. This cannot be undone.':
		'حذف حسابك يزيل نهائيًا معاملاتك وإيصالاتك وميزانياتك وأهداف مدخراتك وجداولك المتكررة وجميع الجلسات النشطة. لا يمكن التراجع عن هذا الإجراء.',
	'Are you sure you want to delete your account? This cannot be undone.':
		'هل أنت متأكد من حذف حسابك؟ لا يمكن التراجع عن هذا الإجراء.',
	'Delete my account': 'حذف حسابي',
	'Your account has been deleted.': 'تم حذف حسابك.',
	'Enter your password to delete your account.': 'أدخل كلمة المرور لحذف حسابك.',
	'Incorrect password.': 'كلمة المرور غير صحيحة.',
	'Too many attempts. Please try again later.': 'عدد المحاولات كبير جدًا. يرجى المحاولة لاحقًا.',
	'Record what you already have. If this month’s payday has passed, include that income here.':
		'سجّل ما لديك الآن. إذا مضى يوم الدخل لهذا الشهر، فأضف ذلك الدخل هنا.',
	'Save changes': 'حفظ التغييرات',
	'Personal finance, simplified': 'إدارة مالية شخصية ببساطة',
	'Know where every qirsh goes.': 'اعرف أين يذهب كل قرش.',
	'Track spending, build savings, and keep your monthly budget moving in the right direction.':
		'تابع إنفاقك، ونمّ مدخراتك، وحافظ على ميزانيتك الشهرية في المسار الصحيح.',
	'qirshly budget workspace': 'مساحة إدارة ميزانية قرشلي',
	'Welcome back': 'مرحبًا بعودتك',
	'Sign in to qirshly': 'سجّل الدخول إلى قرشلي',
	'Your name': 'اسمك',
	'Name or email': 'الاسم أو البريد الإلكتروني',
	'Your name or email': 'اسمك أو بريدك الإلكتروني',
	Password: 'كلمة المرور',
	'Sign in': 'تسجيل الدخول',
	"Don't have an account?": 'ليس لديك حساب؟',
	'Sign up': 'إنشاء حساب',
	'Start your qirshly workspace': 'ابدأ مساحتك المالية في قرشلي',
	'Create your account': 'أنشئ حسابك',
	'Account details': 'بيانات الحساب',
	'Income and balance': 'الدخل والرصيد',
	'At least 8 characters, including a letter and a number.':
		'8 أحرف على الأقل، تتضمن حرفًا واحدًا ورقمًا واحدًا على الأقل.',
	'you@example.com': 'you@example.com',
	'Create account': 'إنشاء الحساب',
	'Already have an account?': 'لديك حساب بالفعل؟',
	Dashboard: 'لوحة التحكم',
	Profile: 'الملف الشخصي',
	Reports: 'التقارير',
	'MONEY, MADE CLEAR': 'أموالك بوضوح',
	'Close navigation menu': 'إغلاق قائمة التنقل',
	'Open navigation menu': 'فتح قائمة التنقل',
	'Collapse sidebar': 'طي الشريط الجانبي',
	'Expand sidebar': 'توسيع الشريط الجانبي',
	'Main navigation': 'التنقل الرئيسي',
	'Account settings': 'إعدادات الحساب',
	'Sign out': 'تسجيل الخروج',
	'Account navigation': 'التنقل في الحساب',
	'qirshly dashboard': 'لوحة تحكم قرشلي',
	'qirshly home': 'الصفحة الرئيسية لقرشلي',
	'Page not found': 'الصفحة غير موجودة',
	'Something went wrong': 'حدث خطأ ما',
	'Skip to content': 'تخطَّ إلى المحتوى',
	Appearance: 'المظهر',
	Light: 'فاتح',
	Dark: 'داكن',
	System: 'النظام',
	'No expenses yet': 'لا توجد مصروفات بعد',
	General: 'عام',
	Food: 'طعام',
	Groceries: 'بقالة',
	Bills: 'فواتير',
	Study: 'دراسة',
	Education: 'تعليم',
	Rent: 'إيجار',
	Salary: 'راتب',
	Transport: 'مواصلات',
	Transportation: 'نقل',
	Shopping: 'تسوق',
	Health: 'صحة',
	Utilities: 'مرافق',
	Entertainment: 'ترفيه',
	Travel: 'سفر',
	Insurance: 'تأمين',
	Savings: 'مدخرات',
	Debt: 'ديون',
	Subscriptions: 'اشتراكات',
	Gifts: 'هدايا',
	Personal: 'شخصي',
	Home: 'منزل',
	Car: 'سيارة',
	Phone: 'هاتف',
	Internet: 'إنترنت',
	Water: 'مياه',
	Electricity: 'كهرباء',
	Gas: 'غاز',
	Other: 'أخرى',
	'Please sign in to add transactions.': 'يرجى تسجيل الدخول لإضافة المعاملات.',
	'Please provide valid transaction details.': 'يرجى إدخال بيانات معاملة صحيحة.',
	'Request body is too large.': 'حجم البيانات المرسلة كبير جدًا.',
	'Please provide a valid name or email and password.':
		'يرجى إدخال اسم أو بريد إلكتروني وكلمة مرور صحيحة.',
	'Contribution exceeds the remaining target or the goal was not found.':
		'مبلغ الإضافة يتجاوز المتبقي من الهدف أو أن الهدف غير موجود.',
	'Please sign in to delete transactions.': 'يرجى تسجيل الدخول لحذف المعاملات.',
	'Please sign in to update transactions.': 'يرجى تسجيل الدخول لتحديث المعاملات.',
	'Invalid transaction ID.': 'معرّف المعاملة غير صالح.',
	'Transaction not found.': 'لم يتم العثور على المعاملة.',
	'Please sign in to add savings goals.': 'يرجى تسجيل الدخول لإضافة أهداف ادخار.',
	'Please provide valid savings goal details.': 'يرجى إدخال بيانات هدف ادخار صحيحة.',
	'Please sign in to contribute to savings goals.': 'يرجى تسجيل الدخول للإضافة إلى أهداف الادخار.',
	'Please sign in to withdraw from savings goals.': 'يرجى تسجيل الدخول للسحب من أهداف الادخار.',
	'Please sign in to delete savings goals.': 'يرجى تسجيل الدخول لحذف أهداف الادخار.',
	'Invalid contribution amount.': 'مبلغ الإضافة غير صالح.',
	'Invalid withdrawal amount.': 'مبلغ السحب غير صالح.',
	'Withdrawal exceeds the saved amount or the goal was not found.':
		'مبلغ السحب يتجاوز المدخرات أو أن الهدف غير موجود.',
	'Invalid savings goal ID.': 'معرّف هدف الادخار غير صالح.',
	'Please sign in to manage budgets.': 'يرجى تسجيل الدخول لإدارة الميزانيات.',
	'Please sign in to manage recurring transactions.':
		'يرجى تسجيل الدخول لإدارة المعاملات المتكررة.',
	'Please provide valid recurring transaction details.':
		'يرجى إدخال بيانات صحيحة للمعاملة المتكررة.',
	'Invalid recurring transaction details.': 'بيانات المعاملة المتكررة غير صالحة.',
	'This recurring transaction is no longer due.': 'هذه المعاملة المتكررة لم تعد مستحقة.',
	'This recurring transaction was already recorded.': 'تم تسجيل هذه المعاملة المتكررة بالفعل.',
	'Recurring transaction not found.': 'لم يتم العثور على المعاملة المتكررة.',
	'This recurring transaction has been completed.': 'اكتملت هذه المعاملة المتكررة.',
	'Invalid recurring transaction ID.': 'معرّف المعاملة المتكررة غير صالح.',
	'Please provide a valid budget category and monthly limit.':
		'يرجى إدخال فئة وحد شهري صالحين للميزانية.',
	'Invalid budget ID.': 'معرّف الميزانية غير صالح.',
	'Too many authentication attempts. Please try again later.':
		'عدد محاولات المصادقة كبير جدًا. يرجى المحاولة لاحقًا.',
	'Invalid name, email, or password.': 'الاسم أو البريد الإلكتروني أو كلمة المرور غير صحيحة.',
	'Please provide a valid email address.': 'يرجى إدخال عنوان بريد إلكتروني صالح.',
	'Base income must be a positive number.': 'يجب أن يكون الدخل الأساسي رقمًا موجبًا.',
	'Base income must be a non-negative number.': 'يجب ألا يكون الدخل الأساسي رقمًا سالبًا.',
	'Current balance must be a non-negative number.': 'يجب ألا يكون الرصيد الحالي رقمًا سالبًا.',
	'Monthly income day must be between 1 and 31.': 'يجب أن يكون يوم الدخل الشهري بين 1 و31.',
	'Email is already registered by another account.': 'هذا البريد الإلكتروني مسجل في حساب آخر.',
	'Name must be between 2 and 32 characters.': 'يجب أن يتراوح الاسم بين حرفين و32 حرفًا.',
	'That name or email is already in use.': 'هذا الاسم أو البريد الإلكتروني مستخدم بالفعل.',
	'Password must be at least 8 characters.': 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
	'Password must include at least one letter and one number.':
		'يجب أن تحتوي كلمة المرور على حرف واحد ورقم واحد على الأقل.',
	'Transaction limit reached. Delete some transactions first.':
		'تم الوصول إلى حد المعاملات. احذف بعض المعاملات أولًا.',
	'Savings goal limit reached. Delete a goal first.':
		'تم الوصول إلى حد أهداف الادخار. احذف هدفًا أولًا.',
	'Budget limit reached. Delete a budget first.': 'تم الوصول إلى حد الميزانيات. احذف ميزانية أولًا.',
	'Recurring transaction limit reached. Delete a schedule first.':
		'تم الوصول إلى حد المعاملات المتكررة. احذف جدولًا أولًا.',
	'Changes saved.': 'تم حفظ التغييرات.',
	'{{count}} due': '{{count}} مستحق',
	'Something went wrong. Please try again.': 'حدث خطأ ما. يُرجى المحاولة مرة أخرى.',
	'Only completed savings goals can be removed.': 'لا يمكن حذف أهداف الادخار إلا بعد اكتمالها.',
	Timezone: 'المنطقة الزمنية',
	'Please choose a valid timezone.': 'يرجى اختيار منطقة زمنية صالحة.',
	'Your local timezone is used for daily dates, base income, and reports.':
		'تُستخدم منطقتك الزمنية المحلية لتحديد التواريخ اليومية والدخل الأساسي والتقارير.',
	'Expenses by category chart': 'رسم بياني للمصروفات حسب الفئة',
	'Income vs. expenses chart': 'رسم بياني للدخل مقابل المصروفات',
	'Loading…': 'جارٍ التحميل…',
	'Loading chart…': 'جارٍ تحميل الرسم البياني…',
	Previous: 'السابق',
	Next: 'التالي',
	Page: 'صفحة',
	'Contact Developer': 'تواصل مع المطوّر',
	Contact: 'تواصل',
	'Get in touch': 'تواصل معنا',
	'We’d love to hear from you': 'يسعدنا أن نسمع منك',
	'Found a bug, have an idea, or just want to say hi? Send a message and it will go straight to the developer.':
		'وجدت خطأً، أو لديك فكرة، أو تريد فقط إلقاء التحية؟ أرسل رسالة وستصل مباشرةً إلى المطوّر.',
	'You can get in touch about:': 'يمكنك التواصل بخصوص:',
	'Bug reports': 'الإبلاغ عن الأخطاء',
	'Something is not working as expected.': 'شيء لا يعمل كما هو متوقع.',
	'Feature requests and suggestions': 'طلبات الميزات والاقتراحات',
	'Ideas that would make qirshly more useful.': 'أفكار تجعل قرشلي أكثر فائدة.',
	'General inquiries': 'استفسارات عامة',
	'Questions about qirshly or how it works.': 'أسئلة حول قرشلي أو طريقة عمله.',
	'Feedback about qirshly': 'ملاحظات حول قرشلي',
	'Tell me what you like or what could be better.': 'أخبرني بما يعجبك أو بما يمكن تحسينه.',
	'Or just to say hi!': 'أو ألقِ التحية فقط!',
	'A friendly hello is always welcome.': 'التحية الودودة مرحّب بها دائمًا.',
	'Send a message': 'أرسل رسالة',
	Subject: 'الموضوع',
	'Choose a subject': 'اختر الموضوع',
	'Bug Report': 'الإبلاغ عن خطأ',
	'Feature Request': 'طلب ميزة',
	'General Inquiry': 'استفسار عام',
	Message: 'الرسالة',
	'Tell me what happened, what you would like to see, or anything else on your mind…':
		'أخبرني بما حدث، أو بما تود رؤيته، أو بأي شيء آخر يدور في ذهنك…',
	'At least {{min}} characters.': '{{min}} حرفًا على الأقل.',
	'{{count}} / {{max}} characters': '{{count}} / {{max}} حرفًا',
	'Reply email': 'بريد الرد',
	'We prefilled your account email. Replace it if you would rather get a reply somewhere else.':
		'ملأنا بريد حسابك مسبقًا. يمكنك استبداله إذا كنت تفضّل أن يصلك الرد على عنوان آخر.',
	'Leave this field empty if you do not need a reply.':
		'اترك هذا الحقل فارغًا إذا لم تكن بحاجة إلى رد.',
	'Please do not include passwords or sensitive financial details.':
		'يرجى عدم تضمين كلمات المرور أو التفاصيل المالية الحساسة.',
	'Send message': 'إرسال الرسالة',
	'Sending…': 'جارٍ الإرسال…',
	'Message received': 'تم استلام الرسالة',
	'Message and image received': 'تم استلام الرسالة والصورة',
	'Thank you for getting in touch. Your message has been saved and the developer will see it.':
		'شكرًا لتواصلك. تم حفظ رسالتك وسيطّلع عليها المطوّر.',
	'Thank you for getting in touch. Your message and image were saved and the developer will see them.':
		'شكرًا لتواصلك. تم حفظ رسالتك وصورتك وسيطّلع عليهما المطوّر.',
	'You can try again {{when}}.': 'يمكنك المحاولة مرة أخرى {{when}}.',
	'Choose a valid subject.': 'اختر موضوعًا صالحًا.',
	'Enter a message.': 'أدخل رسالة.',
	'Message must be at least 5 characters.': 'يجب ألا تقل الرسالة عن 5 أحرف.',
	'Message must be at most 2000 characters.': 'يجب ألا تزيد الرسالة عن 2000 حرف.',
	'Message contains characters that are not allowed.': 'تحتوي الرسالة على أحرف غير مسموح بها.',
	'Enter a valid email address or leave this field empty.':
		'أدخل عنوان بريد إلكتروني صالحًا أو اترك هذا الحقل فارغًا.',
	'The form submission could not be read. Please try again.':
		'تعذرت قراءة النموذج. يرجى المحاولة مرة أخرى.',
	'Your message is too large to submit. Please shorten it and try again.':
		'رسالتك كبيرة جدًا للإرسال. يرجى تقصيرها والمحاولة مرة أخرى.',
	'Your message or image is too large to submit. Choose a smaller image and try again.':
		'رسالتك أو صورتك كبيرة جدًا للإرسال. اختر صورة أصغر وحاول مرة أخرى.',
	'Attach a screenshot of the problem (optional)': 'أرفق لقطة شاشة للمشكلة (اختياري)',
	'Attach an example or reference image (optional)': 'أرفق صورة مثال أو مرجع (اختياري)',
	'Attach an image (optional)': 'أرفق صورة (اختياري)',
	'Accepted formats: JPEG, PNG, WebP, or GIF. Maximum size: 5 MB.':
		'الصيغ المقبولة: JPEG أو PNG أو WebP أو GIF. الحد الأقصى للحجم: 5 ميجابايت.',
	'Choose image': 'اختر صورة',
	'Replace image': 'استبدل الصورة',
	'Remove image': 'إزالة الصورة',
	'Selected image': 'الصورة المحددة',
	'Selected image preview': 'معاينة الصورة المحددة',
	'Uploading image… {{current}} of {{total}}': 'جارٍ رفع الصورة… {{current}} من {{total}}',
	'Image ready to attach.': 'الصورة جاهزة للإرفاق.',
	'Try uploading again': 'حاول رفع الصورة مرة أخرى',
	'{{size}} B': '{{size}} بايت',
	'{{size}} KB': '{{size}} كيلوبايت',
	'{{size}} MB': '{{size}} ميجابايت',
	'Choose a JPEG, PNG, WebP, or GIF image.': 'اختر صورة بصيغة JPEG أو PNG أو WebP أو GIF.',
	'Choose file': 'اختر ملف',
	'The image is too large. Choose an image of 5 MB or smaller.':
		'الصورة كبيرة جدًا. اختر صورة بحجم 5 ميجابايت أو أقل.',
	'The image file is empty. Choose another image.': 'ملف الصورة فارغ. اختر صورة أخرى.',
	'Attach only one image.': 'أرفق صورة واحدة فقط.',
	'The image upload expired. Choose the image again.':
		'انتهت صلاحية رفع الصورة. اختر الصورة مرة أخرى.',
	'Could not upload the image. Check your connection and try again.':
		'تعذر رفع الصورة. تحقق من اتصالك وحاول مرة أخرى.',
	'You have reached the message limit. Please try again later.':
		'لقد وصلت إلى الحد الأقصى للرسائل. يرجى المحاولة لاحقًا.',
	'Messages cannot be sent right now. Please try again later.':
		'تعذر إرسال الرسائل حاليًا. يرجى المحاولة لاحقًا.',
	'Could not send your message. Check your connection and try again.':
		'تعذر إرسال رسالتك. تحقق من اتصالك وحاول مرة أخرى.',
	'Something went wrong and your message was not sent. Please try again.':
		'حدث خطأ ولم تُرسل رسالتك. يرجى المحاولة مرة أخرى.',
	'Sign in to retry notifications.': 'سجّل الدخول لإعادة محاولة إرسال الإشعارات.',
	'You do not have permission to retry notifications.':
		'ليس لديك إذن لإعادة محاولة إرسال الإشعارات.',
	'Email notifications are not configured.': 'إشعارات البريد الإلكتروني غير مهيأة.',
	'Could not retry notifications. Please try again later.':
		'تعذرت إعادة محاولة إرسال الإشعارات. يرجى المحاولة لاحقًا.',
	'Notification delivery': 'تسليم الإشعارات',
	'Pending and failed contact email notifications are retried automatically. You can retry them now if you need an immediate attempt.':
		'تُعاد محاولة إرسال إشعارات البريد الإلكتروني المعلقة والفاشلة تلقائيًا. يمكنك إعادة محاولتها الآن إذا كنت بحاجة إلى محاولة فورية.',
	'Retrying…': 'جارٍ إعادة المحاولة…',
	'Retry notifications now': 'إعادة محاولة الإشعارات الآن',
	'No eligible pending or failed notifications were found to retry.':
		'لم يتم العثور على إشعارات معلقة أو فاشلة مؤهلة لإعادة المحاولة.',
	'Contact notifications: {{claimed}} claimed, {{sent}} accepted by email provider, {{failed}} failed, {{errors}} errors.':
		'إشعارات التواصل: {{claimed}} قيد المعالجة، {{sent}} قبلها مزوّد البريد، {{failed}} فشلت، {{errors}} أخطاء.',
	'This is my email address': 'هذا هو بريدي الإلكتروني',
	'Confirm that this is your email address, or leave the field empty.':
		'أكّد أن هذا بريدك الإلكتروني، أو اترك الحقل فارغًا.'
};

const interpolate = (text: string, params?: TranslationParams): string =>
	params
		? text.replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) =>
				Object.hasOwn(params, name) ? String(params[name]) : placeholder
			)
		: text;

export const translate = (locale: Locale, text: string, params?: TranslationParams): string =>
	interpolate(locale === 'ar' ? (arabicTranslations[text] ?? text) : text, params);

const createCurrencyFormatter = (
	locale: Locale,
	signDisplay: Intl.NumberFormatOptions['signDisplay'] = 'auto'
) =>
	new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
		style: 'currency',
		currency: 'EGP',
		currencyDisplay: locale === 'ar' ? 'symbol' : 'narrowSymbol',
		maximumFractionDigits: 2,
		signDisplay
	});

export const formatCurrency = (amount: number, locale: Locale): string =>
	createCurrencyFormatter(locale).format(amount);

export const formatCurrencyParts = (
	amount: number,
	locale: Locale,
	signDisplay: Intl.NumberFormatOptions['signDisplay'] = 'auto'
): Intl.NumberFormatPart[] => createCurrencyFormatter(locale, signDisplay).formatToParts(amount);

export const getLocalization = (): Localization => {
	const localization = getContext<Localization | undefined>(I18N_CONTEXT);
	if (!localization) throw new Error('Localization context is unavailable.');
	return localization;
};
