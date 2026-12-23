/**
 * Texts of the start page, apart from the others so that no form page has to download them.
 * Only what the PRD promises. Names and lessons are examples and the page says so: no invented numbers, prices or reviews.
 */
const ar = {
  title: 'اصعد نحو الشهادة مع معلم تختاره',
  text: 'دورات كاملة بالفيديو والصوت في مواد الشهادة السودانية. ابدأ بدرس مجاني، ثم اشترك مع المعلم الذي تفهم منه.',
  startStudent: 'ابدأ التعلم مجانًا',
  startTeacher: 'انضم كمعلم',
  example: 'مثال',
  lesson: { subject: 'الفيزياء', title: 'الموجات', teacher: 'أ. أمل', list: ['ما هي الموجة؟', 'طول الموجة والتردد', 'مسائل محلولة', 'موجات الصوت', 'موجات الضوء'], free: 'مجاني' },
  subjects: {
    title: 'اختر مادة، وشاهد الفكرة تتحرك',
    text: 'الشرح الجيد يجعلك ترى الفكرة. هذه لمحة من كل مادة.',
    note: 'رسوم توضيحية. الدورات من إعداد معلمي تعليم.',
    items: {
      physics: { name: 'الفيزياء', lesson: 'البندول البسيط', text: 'لماذا يعود البندول دائمًا؟ لأن الجاذبية تسحبه نحو أدنى نقطة.' },
      maths: { name: 'الرياضيات', lesson: 'منحنى الدالة التربيعية', text: 'كل نقطة على المنحنى هي عدد ومربعه.' },
      chemistry: { name: 'الكيمياء', lesson: 'التفاعل وتصاعد الغاز', text: 'الفقاعات علامة على أن مادة جديدة تتكون.' },
      biology: { name: 'الأحياء', lesson: 'نمو النبات', text: 'الجذر يمتص الماء، والورقة تصنع الغذاء من الضوء.' },
      geography: { name: 'الجغرافيا', lesson: 'ملتقى النيلين', text: 'يلتقي النيل الأزرق والنيل الأبيض في الخرطوم، ثم يمضي النيل شمالًا.' },
      arabic: { name: 'اللغة العربية', lesson: 'الجملة الاسمية', text: 'مبتدأ نبدأ به الكلام، وخبر يتم المعنى.' },
    },
    labels: { blueNile: 'النيل الأزرق', whiteNile: 'النيل الأبيض', khartoum: 'الخرطوم', subject: 'مبتدأ', predicate: 'خبر' },
  },
  students: {
    title: 'كل ما تحتاجه لتذاكر بثقة',
    search: { title: 'ابحث عن معلمك', text: 'بالاسم أو الدورة أو المادة، ثم افتح صفحته واعرف خبرته ومدرسته.', typed: 'فيزياء', results: [['أ', 'أ. أمل', 'الفيزياء'], ['ي', 'أ. ياسر', 'الفيزياء والرياضيات'], ['ه', 'أ. هدى', 'الفيزياء']] },
    free: { title: 'جرّب قبل أن تدفع', text: 'دروس مجانية في الدورات تعرفك على أسلوب المعلم.' },
    listen: { title: 'شاهد أو استمع', text: 'فيديو عندما تجلس للمذاكرة، وصوت عندما تكون في الطريق.' },
    progress: { title: 'أكمل من حيث توقفت', text: 'دوراتك وتقدمك في مكان واحد.', courses: ['الفيزياء', 'الكيمياء', 'الأحياء'] },
    verified: { title: 'معلمون نراجعهم', text: 'نتحقق من هوية كل معلم ونشاهد درسًا له قبل ظهور صفحته.' },
    plans: { title: 'اشترك كما يناسبك', text: 'شهريًا أو سنويًا.', one: 'دورة واحدة', all: 'كل دورات المعلم' },
    pay: { title: 'ادفع محليًا', text: 'عن طريق مزوّدي دفع سودانيين، وتُفتح دروسك بعد الدفع.' },
    hidden: { title: 'خصوصيتك بيدك', text: 'أنت تقرر هل يعرف المعلم أنك زرت صفحته.' },
  },
  teachers: {
    title: 'معلم؟ فصلك الآن بحجم السودان',
    text: 'أنشئ صفحتك، وارفع دوراتك، وحدد أسعارك. لك 70% من السعر الكامل لكل اشتراك، ورسوم الدفع علينا.',
    calculator: {
      title: 'احسب نصيبك',
      price: 'السعر الشهري الذي تختاره',
      students: 'عدد الطلاب المشتركين',
      result: 'نصيبك في الشهر',
      you: 'لك 70%',
      taleem: 'لتعليم 30%',
      note: 'حساب توضيحي بأرقام تختارها أنت، وليس وعدًا بدخل.',
    },
    profile: { name: 'أ. أمل', job: 'معلمة فيزياء', approved: 'معلمة معتمدة', courses: ['الموجات', 'الكهرباء', 'الميكانيكا'] },
    items: [
      ['صفحتك العامة', 'خبرتك وموادك ودوراتك في صفحة يجدها الطلاب.'],
      ['فيديو أو صوت', 'ارفع دروسك ورتبها، واختر الدروس المجانية بنفسك.'],
      ['رصيدك كل شهر', 'نحوّل لك ما كسبته مرة كل شهر.'],
      ['محتواك ملكك', 'لا تُنشر أي دورة قبل موافقتك.'],
    ],
  },
  steps: {
    title: 'أربع خطوات إلى القمة',
    student: 'أنا طالب',
    studentSteps: [
      ['أنشئ حسابك', 'مجانًا، ثم أكّد بريدك.'],
      ['جرّب درسًا', 'ابحث عن مادتك وشاهد درسًا مجانيًا.'],
      ['اشترك', 'ادفع محليًا وتُفتح لك الدروس.'],
      ['اصعد', 'ذاكر، وتابع تقدمك حتى الامتحان.'],
    ],
    teacher: 'أنا معلم',
    teacherSteps: [
      ['أنشئ صفحتك', 'خبرتك وموادك ومدرستك.'],
      ['قدّم للمراجعة', 'أرسل هويتك ودرسًا تجريبيًا.'],
      ['ارفع دروسك', 'رتّب دورتك وحدد سعرها.'],
      ['انشر واكسب', 'استلم رصيدك كل شهر.'],
    ],
  },
  promises: {
    title: 'وعودنا لك',
    items: {
      play: ['بلا إعلانات', 'لا نوقف درسك لنعرض إعلانًا.'],
      hidden: ['بياناتك لك', 'لا نبيع بيانات الطلاب ولا نشاركها.'],
      plan: ['السعر ثابت', 'إذا غيّر المعلم سعره، لا يتغير ما دفعته حتى تنتهي مدتك.'],
      book: ['بلغتين', 'كل صفحة ورسالة بالعربية والإنجليزية.'],
    },
  },
  later: {
    title: 'والقادم أكثر',
    text: 'نخطط لإضافتها لاحقًا:',
    items: { phone: 'تطبيق للهاتف مع تنزيل الدروس', exam: 'امتحانات بنتيجة فورية', book: 'كتب مطبوعة تصلك', school: 'مراحل دراسية أخرى' },
  },
  questions: {
    title: 'أسئلة شائعة',
    items: [
      ['هل التسجيل مجاني؟', 'نعم، للطلاب والمعلمين. تدفع فقط عندما تشترك مع معلم.'],
      ['كم سعر الاشتراك؟', 'كل معلم يحدد أسعاره الشهرية والسنوية، وتراها قبل أن تشترك.'],
      ['هل الدروس مباشرة؟', 'لا، كلها مسجلة. تشاهدها في أي وقت، وتعيدها كما تريد أثناء اشتراكك.'],
      ['هل أستطيع الدراسة من الهاتف؟', 'نعم، يعمل تعليم في متصفح الهاتف والكمبيوتر.'],
      ['من يمكنه التدريس على تعليم؟', 'معلمو مواد الشهادة السودانية. نراجع الهوية ودرسًا تجريبيًا قبل قبول كل معلم.'],
    ],
  },
  end: { title: 'درسك الأول في انتظارك', text: 'أنشئ حسابك في دقائق. التسجيل مجاني.' },
  footer: 'دورات الشهادة السودانية بالفيديو والصوت',
};

export type HomeTexts = typeof ar;

const en: HomeTexts = {
  title: 'Climb to your Sudan Certificate with a teacher you choose',
  text: 'Complete video and audio courses in Sudan Certificate subjects. Start with a free lesson, then subscribe to the teacher who makes it clear.',
  startStudent: 'Start learning free',
  startTeacher: 'Join as a teacher',
  example: 'Example',
  lesson: { subject: 'Physics', title: 'Waves', teacher: 'Ms Amal', list: ['What is a wave?', 'Wavelength and frequency', 'Solved problems', 'Sound waves', 'Light waves'], free: 'Free' },
  subjects: {
    title: 'Pick a subject and watch the idea move',
    text: 'A good explanation lets you see the idea. Here is a glimpse of each subject.',
    note: 'Illustrations. The courses are made by Taleem’s teachers.',
    items: {
      physics: { name: 'Physics', lesson: 'The simple pendulum', text: 'Why does a pendulum always come back? Gravity pulls it towards the lowest point.' },
      maths: { name: 'Maths', lesson: 'The curve of a quadratic', text: 'Every point on the curve is a number and its square.' },
      chemistry: { name: 'Chemistry', lesson: 'Reactions that release gas', text: 'Bubbles are a sign that a new substance is forming.' },
      biology: { name: 'Biology', lesson: 'How a plant grows', text: 'The root takes in water, and the leaf makes food from light.' },
      geography: { name: 'Geography', lesson: 'Where the two Niles meet', text: 'The Blue Nile and the White Nile join at Khartoum, then the Nile runs north.' },
      arabic: { name: 'Arabic', lesson: 'The nominal sentence', text: 'A subject to begin with, and a predicate that completes the meaning.' },
    },
    labels: { blueNile: 'Blue Nile', whiteNile: 'White Nile', khartoum: 'Khartoum', subject: 'Subject', predicate: 'Predicate' },
  },
  students: {
    title: 'Everything you need to study with confidence',
    search: { title: 'Find your teacher', text: 'Search by name, course or subject, then open their page to see their experience and school.', typed: 'Physics', results: [['A', 'Ms Amal', 'Physics'], ['Y', 'Mr Yasir', 'Physics and maths'], ['H', 'Ms Huda', 'Physics']] },
    free: { title: 'Try before you pay', text: 'Free lessons in the courses show you how a teacher explains.' },
    listen: { title: 'Watch or listen', text: 'Video when you sit down to study, audio when you are on the way.' },
    progress: { title: 'Carry on where you stopped', text: 'Your courses and progress in one place.', courses: ['Physics', 'Chemistry', 'Biology'] },
    verified: { title: 'Teachers we review', text: 'We check each teacher’s ID and watch a lesson before their page goes live.' },
    plans: { title: 'Subscribe your way', text: 'Monthly or yearly.', one: 'One course', all: 'All of a teacher’s courses' },
    pay: { title: 'Pay locally', text: 'Through Sudanese payment providers. Your lessons open once you have paid.' },
    hidden: { title: 'Your privacy, your choice', text: 'You decide whether a teacher knows you visited their page.' },
  },
  teachers: {
    title: 'A teacher? Your classroom is now as big as Sudan',
    text: 'Create your page, upload your courses and set your prices. You keep 70% of the full price of every subscription, and we cover the payment fees.',
    calculator: {
      title: 'Work out your share',
      price: 'The monthly price you choose',
      students: 'Students subscribed',
      result: 'Your share each month',
      you: '70% for you',
      taleem: '30% for Taleem',
      note: 'An illustration with numbers you pick, not a promise of income.',
    },
    profile: { name: 'Ms Amal', job: 'Physics teacher', approved: 'Approved teacher', courses: ['Waves', 'Electricity', 'Mechanics'] },
    items: [
      ['Your public page', 'Your experience, subjects and courses on a page students can find.'],
      ['Video or audio', 'Upload and arrange your lessons, and pick which ones are free.'],
      ['Your balance, monthly', 'We send you what you earned once every month.'],
      ['Your content stays yours', 'No course is published until you approve it.'],
    ],
  },
  steps: {
    title: 'Four steps to the top',
    student: 'I am a student',
    studentSteps: [
      ['Create your account', 'It is free. Then verify your email.'],
      ['Try a lesson', 'Find your subject and watch a free lesson.'],
      ['Subscribe', 'Pay locally and your lessons open.'],
      ['Climb', 'Study and follow your progress up to the exam.'],
    ],
    teacher: 'I am a teacher',
    teacherSteps: [
      ['Create your page', 'Your experience, subjects and school.'],
      ['Send it for review', 'Your ID and a sample lesson.'],
      ['Upload your lessons', 'Arrange your course and set its price.'],
      ['Publish and earn', 'Get your balance every month.'],
    ],
  },
  promises: {
    title: 'Our promises to you',
    items: {
      play: ['No ads', 'We never stop your lesson to show one.'],
      hidden: ['Your data is yours', 'We don’t sell or share student data.'],
      plan: ['The price holds', 'If a teacher changes a price, what you paid stands until your period ends.'],
      book: ['Two languages', 'Every page and message in Arabic and English.'],
    },
  },
  later: {
    title: 'And more to come',
    text: 'Planned for later:',
    items: { phone: 'A phone app with lesson downloads', exam: 'Exams with instant results', book: 'Printed books, delivered', school: 'Other school levels' },
  },
  questions: {
    title: 'Questions',
    items: [
      ['Is signing up free?', 'Yes, for students and teachers. You pay only when you subscribe to a teacher.'],
      ['How much is a subscription?', 'Each teacher sets their own monthly and yearly prices. You see them before you subscribe.'],
      ['Are the lessons live?', 'No, they are all recorded. Watch at any time, and repeat them as often as you like while you are subscribed.'],
      ['Can I study on my phone?', 'Yes, Taleem works in the browser on phones and computers.'],
      ['Who can teach on Taleem?', 'Teachers of Sudan Certificate subjects. We review an ID and a sample lesson before accepting each teacher.'],
    ],
  },
  end: { title: 'Your first lesson is waiting', text: 'Create your account in minutes. Signing up is free.' },
  footer: 'Sudan Certificate courses in video and audio',
};

export const home = { ar, en };
