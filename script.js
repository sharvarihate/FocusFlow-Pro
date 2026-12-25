// FocusFlow Pro — all data is saved in this browser.
const STORAGE_KEY = "focusflow-pro-tasks-v1";
let tasks = loadTasks();
let editingId = null;
let timerSeconds = 25 * 60;
let timerInterval = null;
let selectedMinutes = 25;

const $ = (id) => document.getElementById(id);

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not read saved tasks:", error);
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  updateDashboard();
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2200);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function taskMarkup(task) {
  const safeTitle = escapeHTML(task.title);
  const safeCategory = escapeHTML(task.category);
  const due = task.dueDate ? new Date(task.dueDate + "T00:00:00").toLocaleDateString(undefined, {month:"short", day:"numeric"}) : "No due date";
  return `<article class="task-item ${task.completed ? "done" : ""}">
    <input class="task-check" type="checkbox" data-action="toggle" data-id="${task.id}" ${task.completed ? "checked" : ""} aria-label="Mark ${safeTitle} complete">
    <div class="task-copy"><div class="task-title">${safeTitle}</div>
      <div class="task-meta"><span class="priority ${task.priority}">${task.priority} priority</span><span>${safeCategory}</span><span>◷ ${due}</span></div>
    </div>
    <div class="task-actions"><button class="icon-btn" data-action="edit" data-id="${task.id}" aria-label="Edit task">✎</button><button class="icon-btn" data-action="delete" data-id="${task.id}" aria-label="Delete task">✕</button></div>
  </article>`;
}

function renderTaskList(container, list) {
  container.innerHTML = list.length ? list.map(taskMarkup).join("") : `<div class="empty-state">Nothing here yet. Add a task and make a start ✨</div>`;
}

function updateDashboard() {
  const completed = tasks.filter(task => task.completed).length;
  const pending = tasks.length - completed;
  const rate = tasks.length ? Math.round(completed / tasks.length * 100) : 0;

  $("totalCount").textContent = tasks.length;
  $("completedCount").textContent = completed;
  $("pendingCount").textContent = pending;
  $("completionRate").textContent = rate + "%";
  $("analyticsTotal").textContent = tasks.length;
  $("analyticsCompleted").textContent = completed;
  $("analyticsPending").textContent = pending;
  $("analyticsRate").textContent = rate + "%";
  $("progressBar").style.width = rate + "%";
  $("progressMessage").textContent = tasks.length ? `${completed} of ${tasks.length} tasks completed. Keep your momentum going!` : "Your journey starts with one task.";

  const today = new Date().toISOString().slice(0, 10);
  const todaysTasks = tasks.filter(task => !task.completed && (!task.dueDate || task.dueDate <= today));
  renderTaskList($("dashboardTasks"), todaysTasks.slice(0, 5));
  renderAllTasks();
}

function renderAllTasks() {
  const query = $("searchInput").value.trim().toLowerCase();
  const filter = $("filterSelect").value;
  const filtered = tasks.filter(task => {
    const matchesText = task.title.toLowerCase().includes(query) || task.category.toLowerCase().includes(query);
    const matchesStatus = filter === "all" || (filter === "completed" ? task.completed : !task.completed);
    return matchesText && matchesStatus;
  }).sort((a,b) => Number(a.completed) - Number(b.completed));
  renderTaskList($("allTasks"), filtered);
}

function openTaskDialog(task = null) {
  editingId = task ? task.id : null;
  $("dialogTitle").textContent = task ? "Edit task" : "Create a task";
  $("taskTitle").value = task ? task.title : "";
  $("taskPriority").value = task ? task.priority : "medium";
  $("taskDue").value = task ? task.dueDate : "";
  $("taskCategory").value = task ? task.category : "Personal";
  $("taskDialog").showModal();
  $("taskTitle").focus();
}

function closeTaskDialog() {
  $("taskDialog").close();
  editingId = null;
}

$("taskForm").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("taskTitle").value.trim();
  if (!title) return;

  const details = {
    title,
    priority: $("taskPriority").value,
    dueDate: $("taskDue").value,
    category: $("taskCategory").value
  };

  if (editingId) {
    const task = tasks.find(item => item.id === editingId);
    if (task) Object.assign(task, details);
    showToast("Task updated");
  } else {
    tasks.unshift({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), ...details, completed: false, createdAt: new Date().toISOString() });
    showToast("Task added to your workspace");
  }

  saveTasks();
  closeTaskDialog();
});

function handleTaskAction(event) {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const task = tasks.find(item => item.id === target.dataset.id);
  if (!task) return;

  if (target.dataset.action === "toggle") {
    task.completed = target.checked;
    showToast(task.completed ? "Nice work — task completed!" : "Task moved back to pending");
  } else if (target.dataset.action === "delete") {
    if (!confirm(`Delete "${task.title}"?`)) return;
    tasks = tasks.filter(item => item.id !== task.id);
    showToast("Task deleted");
  } else if (target.dataset.action === "edit") {
    openTaskDialog(task);
    return;
  }
  saveTasks();
}

$("dashboardTasks").addEventListener("click", handleTaskAction);
$("dashboardTasks").addEventListener("change", handleTaskAction);
$("allTasks").addEventListener("click", handleTaskAction);
$("allTasks").addEventListener("change", handleTaskAction);

$("searchInput").addEventListener("input", renderAllTasks);
$("filterSelect").addEventListener("change", renderAllTasks);
$("openAddTask").addEventListener("click", () => openTaskDialog());
$("openAddTask2").addEventListener("click", () => openTaskDialog());
$("closeDialog").addEventListener("click", closeTaskDialog);
$("cancelDialog").addEventListener("click", closeTaskDialog);
$("taskDialog").addEventListener("click", event => {
  if (event.target === $("taskDialog")) closeTaskDialog();
});

function showView(name) {
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  const view = $(name + "View");
  if (view) view.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.view === name));
  if (name === "tasks") renderAllTasks();
}

document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => showView(link.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showView(button.dataset.go)));

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

function updateTimerDisplay() {
  $("timerDisplay").textContent = formatTime(timerSeconds);
  $("miniTimer").textContent = formatTime(timerSeconds);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  $("startTimer").textContent = "Start focus";
}

function startTimer() {
  if (timerInterval) {
    stopTimer();
    return;
  }
  $("startTimer").textContent = "Pause";
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerDisplay();
    if (timerSeconds <= 0) {
      stopTimer();
      $("timerMode").textContent = "Session complete!";
      showToast("Session complete. Take a mindful break!");
      alert("Your focus session is complete. Great work!");
    }
  }, 1000);
}

$("startTimer").addEventListener("click", startTimer);
$("resetTimer").addEventListener("click", () => {
  stopTimer();
  timerSeconds = selectedMinutes * 60;
  $("timerMode").textContent = selectedMinutes === 25 ? "Time to focus" : "Take a break";
  updateTimerDisplay();
});

document.querySelectorAll(".preset").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".preset").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  selectedMinutes = Number(button.dataset.minutes);
  stopTimer();
  timerSeconds = selectedMinutes * 60;
  $("timerMode").textContent = selectedMinutes === 25 ? "Time to focus" : "Take a break";
  updateTimerDisplay();
}));

$("todayLabel").textContent = new Date().toLocaleDateString(undefined, {weekday:"long", month:"long", day:"numeric"}).toUpperCase();

updateDashboard();
updateTimerDisplay();
