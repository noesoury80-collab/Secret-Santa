/* Secret Santa — frontend. Configure les deux valeurs ci-dessous avec ton projet Supabase. */
const SUPABASE_URL = "https://gxttmhwebbbvinmrgrtb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0MSoZjrKr0RLFdUkxe-O2A_WfCIUVjT";

const configured = !SUPABASE_URL.includes("TON-PROJET") && !SUPABASE_ANON_KEY.includes("COLLE_ICI");
let db = null;
try {
  if (configured && window.supabase && typeof window.supabase.createClient === "function") {
    db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
} catch (e) {
  console.error("Initialisation Supabase impossible :", e);
}

const $ = (id) => document.getElementById(id);
const homeView = $("home-view"), resultView = $("result-view"), adminView = $("admin-view");
let adminPassword = "";
let lastDashboard = [];

/* Musique de Noël originale, générée par le navigateur (aucun fichier externe). */
let musicContext = null;
let musicTimer = null;
let musicNoteIndex = 0;
const christmasMelody = [
  659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 587.33,
  659.25, 659.25, 659.25, 0, 783.99, 783.99, 783.99, 0,
  659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 587.33,
  659.25, 659.25, 659.25, 659.25, 587.33, 587.33, 659.25, 587.33
];
async function startChristmasMusic() {
  const button = $("music-toggle");
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Audio non disponible");
    if (!musicContext) musicContext = new AudioContextClass();
    await musicContext.resume();
    if (musicTimer) return;
    button.textContent = "♫ Musique activée";
    button.setAttribute("aria-pressed", "true");
    const playNote = () => {
      const frequency = christmasMelody[musicNoteIndex % christmasMelody.length];
      musicNoteIndex++;
      if (!frequency) return;
      const start = musicContext.currentTime;
      const oscillator = musicContext.createOscillator();
      const volume = musicContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.025, start + 0.035);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.27);
      oscillator.connect(volume);
      volume.connect(musicContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.29);
    };
    playNote();
    musicTimer = window.setInterval(playNote, 310);
  } catch (error) {
    button.textContent = "♫ Activer la musique";
    button.setAttribute("aria-pressed", "false");
  }
}
function stopChristmasMusic() {
  if (musicTimer) window.clearInterval(musicTimer);
  musicTimer = null;
  if (musicContext && musicContext.state !== "closed") musicContext.suspend();
  const button = $("music-toggle");
  button.textContent = "♫ Activer la musique";
  button.setAttribute("aria-pressed", "false");
}
$("music-toggle").addEventListener("click", () => {
  if (musicTimer) stopChristmasMusic();
  else startChristmasMusic();
});
// Si l'autoplay est bloqué, le premier geste de l'utilisateur démarre la musique.
window.addEventListener("pointerdown", (event) => {
  if (!event.target.closest("#music-toggle") && !musicTimer) startChristmasMusic();
}, { once: true });
window.addEventListener("keydown", (event) => {
  if (event.target.id !== "music-toggle" && !musicTimer) startChristmasMusic();
}, { once: true });

function showNotice(id, message, good=false) {
  const el = $(id); el.textContent = message || ""; el.style.color = good ? "#39734d" : "";
}
function showView(view) {
  [homeView,resultView,adminView].forEach(v=>v.classList.add("hidden"));
  view.classList.remove("hidden");
  window.scrollTo({top:0,behavior:"smooth"});
}
function requireConfig() {
  if (!configured || !db) {
    showNotice("participant-message","La connexion à la base de données n’est pas disponible. Vérifie le chargement de Supabase et la configuration du site.");
    return false;
  }
  return true;
}

/* Petite mélodie originale, déclenchée uniquement après un clic (les navigateurs bloquent l'autoplay). */
function playJingle() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [659.25,783.99,987.77,783.99,880,1046.5];
    notes.forEach((freq,i)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type="sine"; osc.frequency.value=freq;
      gain.gain.setValueAtTime(0,ctx.currentTime+i*.13);
      gain.gain.linearRampToValueAtTime(.055,ctx.currentTime+i*.13+.025);
      gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+i*.13+.22);
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start(ctx.currentTime+i*.13);osc.stop(ctx.currentTime+i*.13+.24);
    });
    setTimeout(()=>ctx.close(),1500);
  } catch(e) { /* Audio facultatif */ }
}

$("discover-button").addEventListener("click", async()=>{
  if(!requireConfig()) return;
  const code=$("participant-code").value.trim().toUpperCase();
  if(!code){showNotice("participant-message","Entre ton code personnel pour ouvrir ta lettre.");return;}
  const button=$("discover-button");button.disabled=true;button.textContent="Ouverture…";
  try{
    const {data,error}=await db.rpc("get_my_secret_santa",{p_code:code});
    if(error) throw error;
    if(!data || !data.length) throw new Error("Code inconnu. Vérifie les caractères et réessaie.");
    $("recipient-name").textContent=data[0].recipient_name;
    showView(resultView);playJingle();
  }catch(e){showNotice("participant-message",friendlyError(e));}
  finally{button.disabled=false;button.innerHTML='Révéler le secret <span>→</span>';}
});
$("participant-code").addEventListener("keydown",e=>{if(e.key==="Enter")$("discover-button").click();});
$("back-home").addEventListener("click",()=>showView(homeView));

let santaTapCount=0;
function revealSantaSecret(){
  const message=$("santa-secret-message");
  message.textContent="Œuf de Noël trouvé : les P1 gardent le secret… les P2 gardent le papier cadeau. 🎁";
  message.classList.add("revealed");
  santaTapCount=0;
}
$("santa-secret-trigger").addEventListener("click",()=>{
  santaTapCount++;
  if(santaTapCount>=5)revealSantaSecret();
});
const surpriseRunner=$("surprise-runner");
function moveSurpriseRunner(){
  const width=surpriseRunner.offsetWidth,height=surpriseRunner.offsetHeight;
  const margin=14,topSafe=82;
  const maxX=Math.max(margin,window.innerWidth-width-margin);
  const maxY=Math.max(topSafe,window.innerHeight-height-margin);
  const positions=[
    {left:margin,top:topSafe},
    {left:maxX,top:topSafe},
    {left:margin,top:maxY},
    {left:maxX,top:maxY},
    {left:Math.round((window.innerWidth-width)/2),top:Math.round((window.innerHeight-height)/2)}
  ];
  const current=surpriseRunner.getBoundingClientRect();
  const far=positions.filter(p=>Math.abs(p.left-current.left)>width*.8||Math.abs(p.top-current.top)>height*1.5);
  const next=(far.length?far:positions)[Math.floor(Math.random()*(far.length?far:positions).length)];
  surpriseRunner.style.left=next.left+"px";
  surpriseRunner.style.top=next.top+"px";
  surpriseRunner.style.right="auto";
  surpriseRunner.style.bottom="auto";
}
surpriseRunner.addEventListener("pointerenter",moveSurpriseRunner);
surpriseRunner.addEventListener("pointerdown",event=>{event.preventDefault();moveSurpriseRunner();});
surpriseRunner.addEventListener("click",event=>{event.preventDefault();moveSurpriseRunner();});
surpriseRunner.addEventListener("focus",moveSurpriseRunner);


$("admin-open").addEventListener("click",()=>{showView(adminView);$("admin-login").classList.remove("hidden");$("admin-dashboard").classList.add("hidden");showNotice("admin-login-message","");});
$("admin-close").addEventListener("click",()=>showView(homeView));
$("admin-login-button").addEventListener("click",async()=>{
  if(!requireConfig())return;
  const pass=$("admin-password").value;
  if(!pass){showNotice("admin-login-message","Saisis le mot de passe administrateur.");return;}
  const btn=$("admin-login-button");btn.disabled=true;btn.textContent="Connexion…";
  try{
    const {data,error}=await db.rpc("admin_login",{p_password:pass});
    if(error)throw error;
    if(data!==true)throw new Error("Mot de passe incorrect.");
    adminPassword=pass;$("admin-login").classList.add("hidden");$("admin-dashboard").classList.remove("hidden");
    try{await loadDashboard();}catch(e){showNotice("draw-message",friendlyError(e));}
  }catch(e){showNotice("admin-login-message",friendlyError(e));}
  finally{btn.disabled=false;btn.textContent="Connexion →";}
});
$("admin-password").addEventListener("keydown",e=>{if(e.key==="Enter")$("admin-login-button").click();});

async function adminRpc(name,args={}) {
  const {data,error}=await db.rpc(name,{p_password:adminPassword,...args});
  if(error)throw error;return data;
}
function renderAccessCodes(rows){
  const container=$("new-codes");
  if(!rows.length){container.classList.add("hidden");container.innerHTML="";return;}
  container.classList.remove("hidden");
  container.innerHTML="";
  const h=document.createElement("h3");h.textContent="Codes personnels des participants";container.appendChild(h);
  const missing=rows.filter(row=>!row.access_code);
  const hasActiveDraw=rows.some(row=>row.has_drawn);
  const p=document.createElement("p");
  p.textContent=missing.length
    ?"Les anciens codes ne peuvent pas être retrouvés car seule leur empreinte sécurisée est conservée. Tu peux en créer de nouveaux pour ces participants."
    :"Les codes restent affichés ici quand tu rouvres ou actualises le tableau. Garde-les confidentiels.";
  container.appendChild(p);
  const list=document.createElement("div");list.className="code-list";
  rows.forEach(item=>{
    const line=document.createElement("div");line.className="code-item";
    const label=document.createElement("span");label.textContent=item.participant_name+" ";
    const code=document.createElement("b");code.textContent=item.access_code||"Indisponible";
    line.append(label,code);
    if(item.access_code){
      const copy=document.createElement("button");copy.type="button";copy.textContent="Copier";
      copy.addEventListener("click",()=>navigator.clipboard.writeText(item.access_code).then(()=>{copy.textContent="Copié ✓";}).catch(()=>{copy.textContent="Copie impossible";}));
      line.appendChild(copy);
    }
    const remove=document.createElement("button");remove.type="button";remove.className="delete-participant";remove.textContent="Supprimer";
    remove.setAttribute("aria-label","Supprimer "+item.participant_name);
    remove.disabled=hasActiveDraw;
    remove.title=hasActiveDraw?"Réinitialise le tirage avant de supprimer un participant.":"Supprimer "+item.participant_name;
    remove.addEventListener("click",async()=>{
      if(!confirm("Supprimer définitivement "+item.participant_name+" ? Cette action ne peut pas être annulée."))return;
      remove.disabled=true;remove.textContent="Suppression…";
      try{
        const deleted=await adminRpc("admin_delete_participant",{p_participant_id:item.participant_id});
        if(deleted!==true)throw new Error("Participant introuvable.");
        await loadDashboard();
        showNotice("add-message",item.participant_name+" a été supprimé.",true);
      }catch(e){showNotice("add-message",friendlyError(e));remove.disabled=false;remove.textContent="Supprimer";}
    });
    line.appendChild(remove);
    list.appendChild(line);
  });
  container.appendChild(list);
  if(hasActiveDraw){
    const drawHint=document.createElement("p");drawHint.textContent="Pour protéger les associations, réinitialise d’abord le tirage avant de supprimer un participant.";container.appendChild(drawHint);
  }
  if(missing.length){
    const button=document.createElement("button");button.type="button";button.className="secondary-button full-button";
    button.textContent="Créer de nouveaux codes pour "+missing.length+" participant(s)";
    button.addEventListener("click",async()=>{
      if(!confirm("Les anciens codes de ces participants sont irrécupérables. Créer de nouveaux codes désactivera leurs anciens codes. Continuer ?"))return;
      button.disabled=true;button.textContent="Création des codes…";
      try{
        const data=await adminRpc("admin_regenerate_missing_codes");
        await loadDashboard();
        showNotice("add-message",data.length+" nouveau(x) code(s) créé(s). Ils sont maintenant enregistrés dans le tableau.",true);
      }catch(e){showNotice("add-message",friendlyError(e));button.disabled=false;button.textContent="Réessayer la création des codes";}
    });
    container.appendChild(button);
  }
}
async function loadDashboard(){
  lastDashboard=await adminRpc("admin_dashboard");
  const total=lastDashboard.length, drawn=lastDashboard.filter(x=>x.recipient_name).length;
  $("stat-total").textContent=total;$("stat-drawn").textContent=drawn;$("stat-left").textContent=total-drawn;
  renderAccessCodes(lastDashboard);
  const body=$("results-body");body.innerHTML="";
  if(!total){body.innerHTML='<tr><td colspan="3" class="empty-cell">Aucun participant pour le moment.</td></tr>';return;}
  lastDashboard.forEach(row=>{
    const tr=document.createElement("tr");
    [row.participant_name,row.recipient_name||"—"].forEach(value=>{const td=document.createElement("td");td.textContent=value;tr.appendChild(td);});
    const td=document.createElement("td"),span=document.createElement("span");span.className="status"+(row.recipient_name?" done":"");span.textContent=row.recipient_name?"Tirage prêt":"En attente";td.appendChild(span);tr.appendChild(td);body.appendChild(tr);
  });
}
$("refresh-dashboard").addEventListener("click",async()=>{
  const button=$("refresh-dashboard");button.disabled=true;
  try{await loadDashboard();showNotice("draw-message","Le tableau a été actualisé.",true);}
  catch(e){showNotice("draw-message",friendlyError(e));}
  finally{button.disabled=false;}
});
$("add-participants").addEventListener("click",async()=>{
  const names=$("participant-list").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!names.length){showNotice("add-message","Ajoute au moins un prénom.");return;}
  const btn=$("add-participants");btn.disabled=true;btn.textContent="Ajout…";
  try{
    const data=await adminRpc("admin_create_participants",{p_names:names});
    renderAccessCodes(data);
    const csv=["Participant;Code personnel",...data.map(x=>`${csvCell(x.participant_name)};${csvCell(x.access_code)}`)].join("\n");
    downloadFile("codes-secret-santa.csv","\ufeff"+csv,"text/csv;charset=utf-8");
    $("participant-list").value="";
    showNotice("add-message",`${data.length} participant(s) ajouté(s). Le fichier des codes a été téléchargé.`,true);
    try{await loadDashboard();}catch(e){showNotice("draw-message","Participants ajoutés, mais le tableau n’a pas pu être actualisé : "+friendlyError(e));}
  }catch(e){showNotice("add-message",friendlyError(e));}
  finally{btn.disabled=false;btn.innerHTML='Ajouter les participants <span>→</span>';}
});
$("generate-draw").addEventListener("click",async()=>{
  if(!confirm("Lancer le tirage pour tous les participants ? Les associations seront enregistrées."))return;
  const btn=$("generate-draw");btn.disabled=true;btn.textContent="Le Père Noël prépare le tirage…";
  try{
    const data=await adminRpc("admin_generate_draw");
    showNotice("draw-message",`Le tirage est terminé ! ${data} participants ont leur destinataire.`,true);
    await loadDashboard();
  }catch(e){showNotice("draw-message",friendlyError(e));}
  finally{btn.disabled=false;btn.textContent="Lancer le tirage ✨";}
});
$("reset-draw").addEventListener("click",async()=>{
  if(!confirm("Confirmer ? Tous les destinataires seront effacés. Les participants et leurs codes personnels seront conservés."))return;
  const button=$("reset-draw");button.disabled=true;button.textContent="Réinitialisation…";
  showNotice("reset-message","");
  try{
    const success=await adminRpc("admin_reset_draw");
    if(success!==true)throw new Error("La base n’a pas confirmé la réinitialisation.");
    showNotice("reset-message","Le tirage a été réinitialisé. Les participants et leurs codes sont conservés.",true);
    try{await loadDashboard();}
    catch(error){showNotice("draw-message","Le tirage a été réinitialisé, mais l’affichage n’a pas pu être actualisé : "+friendlyError(error));}
  }catch(e){showNotice("reset-message","Échec de la réinitialisation : "+friendlyError(e));}
  finally{button.disabled=false;button.textContent="Effacer les résultats du tirage";}
});
$("export-csv").addEventListener("click",()=>{
  if(!lastDashboard.length){showNotice("draw-message","Aucun résultat à exporter.");return;}
  const rows=[["Participant","Destinataire","Statut"],...lastDashboard.map(x=>[x.participant_name,x.recipient_name||"",x.recipient_name?"Tirage prêt":"En attente"])];
  downloadFile("bilan-secret-santa.csv","\ufeff"+rows.map(r=>r.map(csvCell).join(";")).join("\n"),"text/csv;charset=utf-8");
});
$("admin-logout").addEventListener("click",()=>{adminPassword="";$("admin-password").value="";lastDashboard=[];showView(homeView);});
function csvCell(value){return '"'+String(value??"").replaceAll('"','""')+'"';}
function downloadFile(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
function friendlyError(e){
  const msg=e?.message||String(e);
  if(msg.includes("Code inconnu"))return msg;
  if(msg.toLowerCase().includes("invalid admin password"))return "Mot de passe administrateur incorrect.";
  if(msg.toLowerCase().includes("no participants"))return "Ajoute d'abord les participants.";
  if(msg.toLowerCase().includes("at least two"))return "Il faut au moins deux participants pour effectuer le tirage.";
  if(msg.toLowerCase().includes("already drawn"))return "Un tirage existe déjà. Utilise la réinitialisation si tu veux vraiment le refaire.";
  if(msg.toLowerCase().includes("reset the draw before deleting"))return "Réinitialise d’abord le tirage avant de supprimer un participant.";
  return msg;
}

/* Configuration visible si les identifiants Supabase n'ont pas encore été renseignés. */
if(!configured){
  showNotice("participant-message","Configuration nécessaire : renseigne l'URL et la clé publique Supabase dans app.js, puis publie le site.");
}
