import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import MutamayizChat from './MutamayizChat';
import {openMutamayizStudyGuide,openMutamayizWithDraft,takeMutamayizLaunch} from '@/lib/mutamayizLaunch';
import {assistantSnapshot,newAssistantConversation,setAssistantOwner,updateAssistant} from '@/lib/mutamayizConversation';
import {getISOWeek,WEEKLY_LEARNING_KEY} from '@/lib/weeklyLearning';
import {capacitorLesson} from '../../supabase/functions/_shared/whiteboardCapacitors';
const backend=vi.hoisted(()=>({rpc:vi.fn(),invoke:vi.fn(),getUser:vi.fn(),onAuthStateChange:vi.fn(),unsubscribe:vi.fn(),pullTodos:vi.fn(),pushTodos:vi.fn(),readFile:vi.fn(),authListener:null as null|((e:string,s:unknown)=>void)}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:backend.rpc,functions:{invoke:backend.invoke},auth:{getUser:backend.getUser,onAuthStateChange:backend.onAuthStateChange}}}));
vi.mock('@/lib/todosSync',()=>({getISOWeek:()=> '2026-W46',pullTodos:backend.pullTodos,pushTodos:backend.pushTodos}));
vi.mock('@/components/WeeklyWeaknessIntake',()=>({default:()=> <div>Weakness intake</div>}));
vi.mock('@/lib/mutamayizFile',async importOriginal=>({ ...await importOriginal<typeof import('@/lib/mutamayizFile')>(), readAssistantFile:backend.readFile }));
beforeEach(()=>{
 backend.rpc.mockReset().mockResolvedValue({data:false,error:null});
 localStorage.clear();sessionStorage.clear();takeMutamayizLaunch();setAssistantOwner(null);backend.invoke.mockReset();backend.readFile.mockReset();backend.getUser.mockResolvedValue({data:{user:{id:'student'}}});backend.pushTodos.mockClear().mockResolvedValue(true);backend.pullTodos.mockReset().mockResolvedValue(null);
 backend.onAuthStateChange.mockImplementation((cb)=>{backend.authListener=cb;return{data:{subscription:{unsubscribe:backend.unsubscribe}}};});

});
afterEach(()=>vi.restoreAllMocks());
const send=async(text:string)=>{const input=await screen.findByRole('textbox');await waitFor(()=>expect(input).toBeEnabled());await act(async()=>{fireEvent.change(input,{target:{value:text}});fireEvent.click(screen.getByRole('button',{name:'إرسال'}));});};
describe('single Mutamayiz conversation',()=>{
 it('shows the pause notice and blocks the composer until the assistant resumes', async () => {
  backend.rpc.mockResolvedValueOnce({data:true,error:null});
  const view=render(<MutamayizChat language="ar" />);
  expect(await screen.findByText("متميّز متوقف مؤقتًا.")).toBeInTheDocument();
  expect(screen.getByRole("textbox")).toBeDisabled();
  expect(screen.getByRole("button",{name:"إرسال"})).toBeDisabled();
  expect(backend.invoke).not.toHaveBeenCalled();
  await act(async()=>window.dispatchEvent(new Event("focus")));
  await waitFor(()=>expect(screen.getByRole("textbox")).toBeEnabled());
  view.unmount();
 });

 it('shows on-request Home guidance, prompts locally, and keeps direct subject tools navigable',async()=>{
  const open = vi.fn();
  openMutamayizStudyGuide();
  const view = render(<MutamayizChat language="ar" onOpenTool={open} />);
  fireEvent.click(await screen.findByRole('button', {name:'شوف أدوات المواد'}));
  expect(open).toHaveBeenCalledWith("subjectsHub");
  fireEvent.click(screen.getByRole('button', {name:'ما أعرف شنو أدرس'}));
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toContain('محتار منين أبدي');
  expect(backend.invoke).not.toHaveBeenCalled();
  view.unmount();
  const next = render(<MutamayizChat language="en" />);
  expect(screen.queryByRole('region',{name:'Choose your first step'})).not.toBeInTheDocument();
  act(()=>openMutamayizWithDraft('Help me study chemistry'));
  expect(screen.getByRole('textbox')).toHaveValue('Help me study chemistry');
  expect(backend.invoke).not.toHaveBeenCalled();
  next.unmount();
 });
 it('routes booklet dates through the daily limit and replaces legacy upgrade copy', async () => {
  backend.invoke.mockResolvedValue({ data: { error: "free_credit_limit", reply: "اشترك بالبريميوم لفتح المزيد." }, error: null });
  render(<MutamayizChat language="ar" />);
  await send("ما الغرض من ربط المتسعات على التوازي وبيا سنة ورد؟");
  expect(backend.invoke).toHaveBeenCalledOnce();
  expect(screen.getByRole("log")).toHaveTextContent(/وصلت للحد اليومي من متميّز \(5 رسائل\)/);
  expect(screen.getByRole("log")).not.toHaveTextContent(/بريميوم|اشترك/);
 });
 it('offers paper review directly from the signed-in chat',async()=>{
  const open = vi.fn();
  render(<MutamayizChat language="ar" onOpenTool={open} />);
  fireEvent.click(await screen.findByRole('button', {name:/ورقتك تحچي/}));
  expect(open).toHaveBeenCalledWith("paperReview");
  expect(backend.invoke).not.toHaveBeenCalled();
 });
 it('renders source status under the answer and preserves it across entry points',async()=>{
  backend.invoke.mockResolvedValue({data:{reply:'السعة C = Q/V.',scienceEvidence:{academicYear:'2026-2027',sources:[]}},error:null});
  const first=render(<MutamayizChat language="ar"/>);await send('عرّف السعة');
  expect(screen.getByRole('region',{name:'مصادر الجواب'})).toHaveTextContent('صفحة الكتاب: غير متحقق');
  first.unmount();const second=render(<MutamayizChat language="ar"/>);
  expect(await screen.findByRole('region',{name:'مصادر الجواب'})).toBeInTheDocument();second.unmount();
 });
 it('sends the current file name and text on every question and stops sending it after removal',async()=>{
  backend.readFile.mockResolvedValue({name:'الهندسة الفضائية.pdf',text:'A plane intersects a sphere in a circle.',pages:[{page:3,text:'A plane intersects a sphere in a circle.'}]});
  backend.invoke.mockResolvedValue({data:{reply:'I can read the attached lesson.'},error:null});
  const view=render(<MutamayizChat language="ar"/>);await waitFor(()=>expect(screen.getByRole('textbox')).toBeEnabled());
  await act(async()=>fireEvent.change(view.container.querySelector('input[type=file]')!,{target:{files:[new File(['lesson'],'الهندسة الفضائية.pdf')]}}));
  expect(await screen.findByText('الهندسة الفضائية.pdf')).toBeInTheDocument();
  await send('حصلت الملف؟');await send('اشرحلي المثال');
  for(const call of backend.invoke.mock.calls)expect(call[1].body).toMatchObject({attachmentName:'الهندسة الفضائية.pdf',clientContext:'A plane intersects a sphere in a circle.'});
  fireEvent.click(screen.getByRole('button',{name:'حذف الملف'}));await send('حصلت الملف؟');
  expect(backend.invoke.mock.calls[2][1].body).not.toHaveProperty('clientContext');expect(backend.invoke.mock.calls[2][1].body).not.toHaveProperty('attachmentName');view.unmount();
 });
 it('clears a previous attachment when the replacement has no readable text and shows an OCR hint',async()=>{
  backend.readFile.mockResolvedValue({name:'scan.pdf',text:'',pages:[]});const view=render(<MutamayizChat language="ar"/>);await waitFor(()=>expect(screen.getByRole('textbox')).toBeEnabled());
  act(()=>updateAssistant('student',state=>({...state,file:{id:'old-file',name:'old.pdf',text:'old text'}})));
  await act(async()=>fireEvent.change(view.container.querySelector('input[type=file]')!,{target:{files:[new File(['scan'],'scan.pdf')]}}));
  expect(assistantSnapshot().file).toBeNull();expect(screen.getByRole('alert')).toHaveTextContent('OCR');expect(screen.queryByText('scan.pdf')).not.toBeInTheDocument();view.unmount();
 });
 it('clears unsent personal text when another student signs in',async()=>{
  const view=render(<MutamayizChat language="ar"/>);
  const input=screen.getByRole('textbox');await waitFor(()=>expect(input).toBeEnabled());
  fireEvent.change(input,{target:{value:'private unsent text'}});
  act(()=>backend.authListener?.('SIGNED_IN',{user:{id:'second-student'}}));
  expect(input).toHaveValue('');expect(assistantSnapshot().owner).toBe('second-student');view.unmount();
 });
 it('offers a retry instead of confirming success when plan synchronization fails',async()=>{
  backend.pushTodos.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  backend.invoke.mockResolvedValue({data:{reply:'```plan\n{"tasks":[{"day":"السبت","text":"مراجعة الرنين"}]}\n```'},error:null});
  const view=render(<MutamayizChat language="ar"/>);await send('رتبلي جدول');
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'أوافق على الخطة وأضيفها لمهامي'})));
  expect(screen.queryByRole('button',{name:'الخطة انضافت لمهامك'})).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('مزامنة');
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'أوافق على الخطة وأضيفها لمهامي'})));
  expect(screen.getByRole('button',{name:'الخطة انضافت لمهامك'})).toBeDisabled();
  expect(JSON.parse(localStorage.getItem('app_todos_v1')!)).toHaveLength(1);view.unmount();
 });
 it('discards a file that finishes reading after another entry point starts a new conversation',async()=>{
  let finish!:(value:{name:string;text:string})=>void;backend.readFile.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  const view=render(<MutamayizChat language="ar"/>);await waitFor(()=>expect(screen.getByRole('textbox')).toBeEnabled());
  fireEvent.change(view.container.querySelector('input[type=file]')!,{target:{files:[new File(['lesson'],'lesson.txt')]}});
  act(()=>newAssistantConversation('student'));
  await act(async()=>finish({name:'lesson.txt',text:'old conversation file'}));
  expect(assistantSnapshot().file).toBeNull();view.unmount();
 });
 it('does not write a previous account profile after its plan sync completes late',async()=>{
  let finish!:(value:boolean)=>void;backend.pushTodos.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  backend.invoke.mockResolvedValue({data:{reply:'```plan\n{"tasks":[{"day":"السبت","text":"مراجعة الرنين"}]}\n```'},error:null});
  const view=render(<MutamayizChat language="ar"/>);await send('رتبلي جدول');
  act(()=>updateAssistant('student',state=>({...state,profile:{isoWeek:getISOWeek(),subject:'physics',chapterKey:'ch3',chapterNumber:3,topicKey:'resonance',topicEn:'Resonance',topicAr:'الرنين',weaknessText:'old profile',updatedAt:''}})));
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'أوافق على الخطة وأضيفها لمهامي'})));
  await waitFor(()=>expect(backend.pushTodos).toHaveBeenCalledOnce());
  act(()=>backend.authListener?.('SIGNED_IN',{user:{id:'second-student'}}));
  localStorage.setItem(WEEKLY_LEARNING_KEY,JSON.stringify({owner:'second-student'}));
  await act(async()=>finish(true));
  expect(JSON.parse(localStorage.getItem(WEEKLY_LEARNING_KEY)!)).toEqual({owner:'second-student'});view.unmount();
 });
 it('approves a shared plan only once when two entry points are open',async()=>{
  backend.invoke.mockResolvedValue({data:{reply:'```plan\n{"tasks":[{"day":"السبت","text":"مراجعة الرنين"}]}\n```'},error:null});
  const initial=render(<MutamayizChat language="ar"/>);await send('رتبلي جدول');initial.unmount();
  let finish!:(value:boolean)=>void;backend.pushTodos.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  const view=render(<><MutamayizChat language="ar"/><MutamayizChat language="ar"/></>);
  await waitFor(()=>screen.getAllByRole('textbox').forEach(input=>expect(input).toBeEnabled()));
  const buttons=screen.getAllByRole('button',{name:'أوافق على الخطة وأضيفها لمهامي'});
  await act(async()=>{fireEvent.click(buttons[0]);fireEvent.click(buttons[1]);});
  expect(backend.pushTodos).toHaveBeenCalledOnce();
  await act(async()=>finish(true));
  expect(screen.getAllByRole('button',{name:'الخطة انضافت لمهامك'})).toHaveLength(2);
  expect(JSON.parse(localStorage.getItem('app_todos_v1')!)).toHaveLength(1);view.unmount();
 });
 it('carries the personalized planning shortcut through an asynchronous auth check',async()=>{
  let authenticated!:(result:unknown)=>void;
  backend.getUser.mockImplementationOnce(()=>new Promise(resolve=>{authenticated=resolve;}));
  backend.invoke.mockResolvedValue({data:{reply:'خلينا نرتب وقت مراجعة الرنين.'},error:null});
  localStorage.setItem(WEEKLY_LEARNING_KEY,JSON.stringify({isoWeek:getISOWeek(),subject:'physics',chapterKey:'ch3',chapterNumber:3,topicKey:'resonance',topicEn:'Resonance',topicAr:'الرنين',weaknessText:'مفاعلات الدائرة',updatedAt:new Date().toISOString()}));
  sessionStorage.setItem('companion:autoSchedule','1');
  const view=render(<MutamayizChat language="ar"/>);
  await act(async()=>authenticated({data:{user:{id:'student'}}}));
  expect(screen.getByRole('textbox')).toHaveValue('رتبلي جدول دراسة');
  await send('رتبلي جدول دراسة');
  expect(backend.invoke.mock.calls[0][1].body.learningProfile.topicEn).toBe('Resonance');view.unmount();
 });
 it('uses one backend and carries history from a scientific question to support',async()=>{
  backend.invoke.mockResolvedValueOnce({data:{reply:'الرنين عند تساوي المفاعلتين.'},error:null}).mockResolvedValueOnce({data:{reply:'أسمعك، احچيلي شنو مضايقك.'},error:null});
  const view=render(<MutamayizChat language="ar"/>);
  expect(screen.getByRole('heading',{name:'متميز'})).toBeInTheDocument();
  await send('اشرح الرنين');await screen.findByText('الرنين عند تساوي المفاعلتين.');
  await send('عندي ضغط من الامتحان');await screen.findByText('أسمعك، احچيلي شنو مضايقك.');
  const [name,payload]=backend.invoke.mock.calls[1];expect(name).toBe('excellence-companion');expect(payload.body.mode).toBe('unified');expect(payload.body.messages.map((m:{content:string})=>m.content)).toContain('اشرح الرنين');
  view.unmount();const reopened=render(<MutamayizChat language="ar"/>);expect(await screen.findByText('أسمعك، احچيلي شنو مضايقك.')).toBeInTheDocument();reopened.unmount();
 });
 it('requires explicit approval before adding a plan and prevents repeated approval',async()=>{
  backend.invoke.mockResolvedValue({data:{reply:'خطة مقترحة.\n```plan\n{"tasks":[{"day":"السبت","text":"مراجعة الرنين"}]}\n```'},error:null});
  const view=render(<MutamayizChat language="ar"/>);await send('رتبلي جدول');const approve=await screen.findByRole('button',{name:'أوافق على الخطة وأضيفها لمهامي'});
  expect(screen.getByRole('region',{name:'مراجعة الخطة'})).toHaveTextContent('السبت: مراجعة الرنين');
  expect(backend.pushTodos).not.toHaveBeenCalled();expect(localStorage.getItem('app_todos_v1')).toBeNull();
  await act(async()=>fireEvent.click(approve));await screen.findByRole('button',{name:'الخطة انضافت لمهامك'});expect(backend.pushTodos).toHaveBeenCalledOnce();expect(JSON.parse(localStorage.getItem('app_todos_v1')!)).toHaveLength(1);
  expect(screen.getByRole('button',{name:'الخطة انضافت لمهامك'})).toBeDisabled();view.unmount();
 });
 it('preserves account and local tasks when approving a new plan on a fresh browser',async()=>{
  backend.pullTodos.mockResolvedValue([{id:'parent-task',text:'مهمة ولي الأمر',day:'Sunday',done:false,source:'parent'}]);
  localStorage.setItem('app_todos_v1',JSON.stringify([{id:'local-task',text:'مهمتي السابقة',done:false}]));
  backend.invoke.mockResolvedValue({data:{reply:'```plan\n{"tasks":[{"day":"السبت","text":"مراجعة الرنين"}]}\n```'},error:null});
  const view=render(<MutamayizChat language="ar"/>);await send('رتبلي جدول');
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'أوافق على الخطة وأضيفها لمهامي'})));
  expect(backend.pushTodos.mock.calls[0][0].map((task:{text:string})=>task.text)).toEqual(['مهمة ولي الأمر','مهمتي السابقة','مراجعة الرنين']);view.unmount();
 });
 it('opens only validated tool buttons and drops account A state on sign out',async()=>{
  backend.invoke.mockResolvedValue({data:{reply:'[[tool:malazam|الملازم]] [[tool:adminDashboard|الإدارة]]'},error:null});const open=vi.fn();
  const view=render(<MutamayizChat language="ar" onOpenTool={open}/>);await send('وين الملازم؟');fireEvent.click(await screen.findByRole('button',{name:'الملازم'}));expect(open).toHaveBeenCalledWith('malazam');expect(screen.queryByRole('button',{name:'الإدارة'})).not.toBeInTheDocument();
  act(()=>backend.authListener?.('SIGNED_OUT',null));expect(assistantSnapshot().messages).toEqual([]);expect(await screen.findByText('سجّل دخولك حتى تحچي ويا متميز.')).toBeInTheDocument();view.unmount();
 });
 it('does not duplicate a request when send is pressed twice',async()=>{
  let finish!:(result:unknown)=>void;backend.invoke.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const view=render(<MutamayizChat language="ar"/>);
  await send('ساعدني');fireEvent.click(screen.getByRole('button',{name:'إرسال'}));expect(backend.invoke).toHaveBeenCalledOnce();await act(async()=>finish({data:{reply:'هلا بيك'},error:null}));view.unmount();
 });
 it('opens the reviewed board from a signed-in study reply and returns to the same conversation', async () => {
  const question = 'اشرحلي سعة المتسعة ذات اللوحين';
  backend.invoke
   .mockResolvedValueOnce({data:{reply:'المسافة بين اللوحين تأثر على السعة.',studyTopic:'المتسعات · الفصل الأول'},error:null})
   .mockResolvedValueOnce({data:{lesson:capacitorLesson()},error:null});
  render(<MutamayizChat language="ar" />);
  await send(question);
  fireEvent.change(screen.getByRole('textbox'), {target:{value:'نص باقي بالمحادثة'}});
  fireEvent.click(screen.getByRole('button',{name:'اشرحلي عالسبورة'}));
  expect(await screen.findByRole('dialog', {name:'سبورة متميّز'})).toBeInTheDocument();
  expect(await screen.findByRole('heading', {name:'سعة المتسعة ذات اللوحين'})).toBeInTheDocument();
  expect(backend.invoke.mock.calls[1][1].body).toMatchObject({mode:'whiteboard_lesson',board:{question,topic:'المتسعات · الفصل الأول',language:'ar'}});
  fireEvent.click(screen.getByRole('button',{name:'رجوع للمحادثة'}));
  expect(await screen.findByText('المسافة بين اللوحين تأثر على السعة.')).toBeVisible();
  expect(screen.getByRole('textbox')).toHaveValue('نص باقي بالمحادثة');
 });
 it('shows the year and round in the conversation even with an older deployed function', async () => {
  backend.invoke.mockResolvedValueOnce({data:{reply:'طول موجة العتبة حدّ للانبعاث الكهروضوئي.'},error:null});
  render(<MutamayizChat language="ar" />);
  await send('ما المقصود بطول موجة العتبة؟');
  expect(await screen.findByText(/2024، الدور الأول، صفحة الملف 208/)).toBeVisible();
  expect(screen.getByRole('log')).toHaveTextContent('طول موجة العتبة حدّ للانبعاث الكهروضوئي.');
  expect(backend.invoke).toHaveBeenCalledOnce();
 });
 it('answers an exam date request in the reply without invoking the model', async () => {
  backend.invoke.mockResolvedValue({ data: { reply: 'سجل الملزمة' }, error: null });
  render(<MutamayizChat language="ar" />);
  await send('ما الغرض من ربط المتسعات على التوازي وبيا سنة ورد؟');
  expect(await screen.findByText(/2022، الدور الثاني، تطبيقي، صفحة الملف 20/)).toBeVisible();
  expect(backend.invoke).toHaveBeenCalledOnce();
 });
 it('uses the attached PDF pages from the reply and asks for the source after the file is removed', async () => {
  const pages = [{page:7,text:'الزخم حاصل ضرب الكتلة بالسرعة.'}];
  backend.readFile.mockResolvedValue({name:'فيزياء.pdf',text:pages[0].text,pages});
  backend.invoke
   .mockResolvedValueOnce({data:{reply:'هذا شرح الزخم.'},error:null})
   .mockResolvedValueOnce({data:{error:'missing_source'},error:null});
  const view = render(<MutamayizChat language="ar" />);
  await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
  await act(async()=>fireEvent.change(view.container.querySelector('input[type=file]')!,{target:{files:[new File(['test'],'فيزياء.pdf')]}}));
  await send('اشرحلي الصفحة');
  fireEvent.click(screen.getByRole('button',{name:'اشرحلي عالسبورة'}));
  expect(await screen.findByText('نحتاج مصدر للشرح')).toBeInTheDocument();
  expect(backend.invoke.mock.calls[1][1].body).toMatchObject({mode:'whiteboard_lesson',board:{attachment:{name:'فيزياء.pdf',pages}}});
  fireEvent.click(screen.getByRole('button',{name:'رجوع للمحادثة'}));
  fireEvent.click(screen.getByRole('button',{name:'حذف الملف'}));
  fireEvent.click(screen.getByRole('button',{name:'اشرحلي عالسبورة'}));
  expect(await screen.findByText(/ملف هالرد انشال/)).toBeInTheDocument();
  expect(backend.invoke).toHaveBeenCalledTimes(2);
 });
});


it("reacts to the composer, a pending answer, and a successful reply", async () => {
  let finish!: (result: unknown) => void;
  backend.invoke.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<MutamayizChat language="en" />);
  const input = screen.getByRole("textbox");
  await waitFor(() => expect(input).toBeEnabled());
  const mascot = () => view.container.querySelector("header [data-mascot-state]");
  expect(mascot()).toHaveAttribute("data-mascot-state", "idle");
  fireEvent.focus(input);
  expect(mascot()).toHaveAttribute("data-mascot-state", "listening");
  fireEvent.blur(input);
  expect(mascot()).toHaveAttribute("data-mascot-state", "idle");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "Explain resonance" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(mascot()).toHaveAttribute("data-mascot-state", "thinking"));
  fireEvent.blur(input);
  await act(async () => finish({ data: { reply: "Resonance explanation." }, error: null }));
  expect(mascot()).toHaveAttribute("data-mascot-state", "idle");
  expect(await screen.findByText("Resonance explanation.")).toBeVisible();
  expect(mascot()?.querySelector(".mutamayiz-mascot-reply")).toBeInTheDocument();

  backend.invoke.mockResolvedValueOnce({ data: { reply: "Please try later.", temporary: true }, error: null });
  fireEvent.change(input, { target: { value: "Another question" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Please try later.")).toBeVisible();
  expect(mascot()?.querySelector(".mutamayiz-mascot-reply")).not.toBeInTheDocument();
});
