// Notification Management

let notificationPermission = Notification.permission;

// Request notification permission
document.getElementById('notifBtn').addEventListener('click', async () => {
  if (!('Notification' in window)) {
    alert('This browser does not support notifications');
    return;
  }

  if (notificationPermission === 'granted') {
    showToast('✅ Notifications already enabled');
    return;
  }

  const permission = await Notification.requestPermission();
  notificationPermission = permission;

  if (permission === 'granted') {
    showToast('✅ Notifications enabled!');
    new Notification('TaskAlert', {
      body: 'You\'ll receive reminders for your tasks',
      icon: 'icon-192.png',
      badge: 'icon-192.png'
    });
  } else {
    showToast('❌ Notification permission denied', 'error');
  }
});

// Schedule notification for a task
function scheduleNotification(task) {
  if (notificationPermission !== 'granted') return;

  const dueTime = new Date(task.dueDate).getTime();
  const now = Date.now();
  const delay = dueTime - now;

  if (delay <= 0) return; // Task is in the past

  setTimeout(() => {
    if ('serviceWorker' in navigator && 'Notification' in window) {
      navigator.serviceWorker.ready.then(registration => {
        registration.showNotification('⏰ Task Due!', {
          body: task.title,
          icon: 'icon-192.png',
          badge: 'icon-192.png',
          tag: `task-${task.id}`,
          requireInteraction: true,
          actions: [
            { action: 'complete', title: 'Mark Complete' },
            { action: 'view', title: 'View Task' }
          ]
        });
      });
    }
  }, delay);
}

// Check for overdue tasks on load
function checkOverdueTasks() {
  const tasks = JSON.parse(localStorage.getItem('taskalert_tasks') || '[]');
  const now = Date.now();
  
  tasks.forEach(task => {
    if (!task.completed) {
      const dueTime = new Date(task.dueDate).getTime();
      if (dueTime <= now && dueTime > now - 60000) { // Within last minute
        scheduleNotification(task);
      }
    }
  });
}

// Check every minute
setInterval(checkOverdueTasks, 60000);
checkOverdueTasks();

function showToast(message, type) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
