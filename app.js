// TaskAlert - Main App Logic

class TaskManager {
  constructor() {
    this.tasks = this.loadTasks();
    this.currentFilter = 'all';
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.render();
    this.updateStats();
    this.setupInstallPrompt();
  }

  setupEventListeners() {
    // Form submission
    document.getElementById('taskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.addTask();
    });

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.currentFilter = e.target.dataset.filter;
        this.render();
      });
    });
  }

  addTask() {
    const title = document.getElementById('taskTitle').value.trim();
    const desc = document.getElementById('taskDesc').value.trim();
    const date = document.getElementById('taskDate').value;
    const time = document.getElementById('taskTime').value;
    const priority = document.getElementById('taskPriority').value;

    if (!title || !date || !time) {
      this.showToast('Please fill in all required fields', 'error');
      return;
    }

    const task = {
      id: Date.now(),
      title,
      desc,
      dueDate: `${date}T${time}`,
      priority,
      completed: false,
      createdAt: new Date().toISOString()
    };

    this.tasks.unshift(task);
    this.saveTasks();
    this.render();
    this.updateStats();
    
    // Reset form
    document.getElementById('taskForm').reset();
    
    this.showToast('✅ Task added successfully!');
    
    // Schedule notification
    scheduleNotification(task);
  }

  deleteTask(id) {
    if (confirm('Delete this task?')) {
      this.tasks = this.tasks.filter(t => t.id !== id);
      this.saveTasks();
      this.render();
      this.updateStats();
      this.showToast('🗑️ Task deleted');
    }
  }

  toggleTask(id) {
    const task = this.tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      this.saveTasks();
      this.render();
      this.updateStats();
    }
  }

  exportTask(id) {
    const task = this.tasks.find(t => t.id === id);
    if (!task) return;

    const ics = this.generateICS(task);
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${task.title.replace(/\s+/g, '_')}.ics`;
    a.click();
    
    URL.revokeObjectURL(url);
    this.showToast('📅 Calendar file downloaded!');
  }

  generateICS(task) {
    const start = new Date(task.dueDate);
    const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour duration
    
    const formatDate = (date) => {
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//TaskAlert//EN
BEGIN:VEVENT
UID:${task.id}@taskalert.app
DTSTAMP:${formatDate(new Date())}
DTSTART:${formatDate(start)}
DTEND:${formatDate(end)}
SUMMARY:${task.title}
DESCRIPTION:${task.desc || 'No description'}
PRIORITY:${task.priority === 'high' ? '1' : task.priority === 'medium' ? '5' : '9'}
STATUS:${task.completed ? 'COMPLETED' : 'CONFIRMED'}
END:VEVENT
END:VCALENDAR`;
  }

  render() {
    const list = document.getElementById('tasksList');
    let filtered = this.tasks;

    if (this.currentFilter === 'active') {
      filtered = this.tasks.filter(t => !t.completed);
    } else if (this.currentFilter === 'completed') {
      filtered = this.tasks.filter(t => t.completed);
    }

    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <p>No ${this.currentFilter === 'all' ? '' : this.currentFilter} tasks</p>
        </div>
      `;
      return;
    }

    list.innerHTML = filtered.map(task => this.renderTask(task)).join('');

    // Add event listeners
    filtered.forEach(task => {
      const el = document.querySelector(`[data-task-id="${task.id}"]`);
      if (!el) return;

      el.querySelector('.task-checkbox').addEventListener('change', () => this.toggleTask(task.id));
      el.querySelector('.delete-btn').addEventListener('click', () => this.deleteTask(task.id));
      el.querySelector('.export-btn').addEventListener('click', () => this.exportTask(task.id));
    });
  }

  renderTask(task) {
    const dueDate = new Date(task.dueDate);
    const now = new Date();
    const isOverdue = dueDate < now && !task.completed;
    
    const dateStr = dueDate.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: dueDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
    
    const timeStr = dueDate.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit'
    });

    const priorityIcons = {
      high: '🔴',
      medium: '🟡',
      low: '🟢'
    };

    return `
      <div class="task-item ${task.completed ? 'completed' : ''}" data-task-id="${task.id}">
        <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} />
        
        <div class="task-content">
          <div class="task-title">${this.escapeHtml(task.title)}</div>
          ${task.desc ? `<div class="task-desc">${this.escapeHtml(task.desc)}</div>` : ''}
          <div class="task-meta">
            <span class="${isOverdue ? 'overdue' : ''}">
              📅 ${dateStr} • ⏰ ${timeStr}
            </span>
            <span class="priority-${task.priority}">
              ${priorityIcons[task.priority]} ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
            </span>
          </div>
        </div>
        
        <div class="task-actions">
          <button class="icon-btn export-btn" title="Export to calendar">📥</button>
          <button class="icon-btn delete-btn" title="Delete task">🗑️</button>
        </div>
      </div>
    `;
  }

  updateStats() {
    const total = this.tasks.length;
    const active = this.tasks.filter(t => !t.completed).length;
    const completed = this.tasks.filter(t => t.completed).length;
    const overdue = this.tasks.filter(t => {
      return !t.completed && new Date(t.dueDate) < new Date();
    }).length;

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statActive').textContent = active;
    document.getElementById('statCompleted').textContent = completed;
    document.getElementById('statOverdue').textContent = overdue;
  }

  loadTasks() {
    const stored = localStorage.getItem('taskalert_tasks');
    return stored ? JSON.parse(stored) : [];
  }

  saveTasks() {
    localStorage.setItem('taskalert_tasks', JSON.stringify(this.tasks));
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideIn 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  setupInstallPrompt() {
    let deferredPrompt;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      
      const installBtn = document.getElementById('installBtn');
      installBtn.hidden = false;

      installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        
        if (outcome === 'accepted') {
          this.showToast('🎉 App installed successfully!');
        }
        
        deferredPrompt = null;
        installBtn.hidden = true;
      });
    });
  }
}

// Initialize app
const app = new TaskManager();