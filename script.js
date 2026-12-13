document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('task-form');
    const taskInput = document.getElementById('task-input');
    const dateInput = document.getElementById('deadline-date');
    const timeInput = document.getElementById('deadline-time');
    const taskList = document.getElementById('task-list');
    const emptyMessage = document.getElementById('empty-message');
    const sortSelect = document.getElementById('sort-select');
    const listTitle = document.getElementById('list-title');
    const filterCards = document.querySelectorAll('.card');

    const FILTER_TITLES = {
        all: 'Все задачи',
        today: 'На сегодня',
        overdue: 'Просроченные',
        done: 'Выполненные'
    };

    let tasks = loadTasks();
    let currentFilter = 'all';

    document.getElementById('today-date').textContent =
        new Date().toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });

    form.addEventListener('submit', addTask);
    taskList.addEventListener('click', manageTask);
    sortSelect.addEventListener('change', render);
    filterCards.forEach(card => {
        card.addEventListener('click', () => {
            currentFilter = card.dataset.filter;
            filterCards.forEach(c => c.classList.toggle('active', c === card));
            render();
        });
    });

    // Обновляем статус «просрочено» раз в минуту
    setInterval(render, 60000);
    render();

    function addTask(e) {
        e.preventDefault();
        const text = taskInput.value.trim();
        if (!text) return;

        tasks.push({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            text,
            completed: false,
            date: dateInput.value,
            time: dateInput.value ? timeInput.value : '',
            createdAt: Date.now()
        });

        saveTasks();
        form.reset();
        taskInput.focus();
        render();
    }

    function manageTask(e) {
        const item = e.target.closest('.task-item');
        if (!item) return;
        const id = item.dataset.id;

        if (e.target.closest('.delete-task-btn')) {
            tasks = tasks.filter(t => t.id !== id);
        } else if (e.target.classList.contains('task-checkbox')) {
            const task = tasks.find(t => t.id === id);
            if (task) task.completed = e.target.checked;
        } else {
            return;
        }
        saveTasks();
        render();
    }

    // ---------- Даты ----------
    function pad(n) { return String(n).padStart(2, '0'); }

    function dateToStr(d) {
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

    function getDeadline(task) {
        if (!task.date) return null;
        return new Date(`${task.date}T${task.time || '23:59'}`);
    }

    function isOverdue(task) {
        const d = getDeadline(task);
        return !task.completed && d !== null && d < new Date();
    }

    function isToday(task) {
        return task.date === dateToStr(new Date());
    }

    function formatDeadline(task) {
        const today = new Date();
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);

        let label;
        if (task.date === dateToStr(today)) label = 'Сегодня';
        else if (task.date === dateToStr(tomorrow)) label = 'Завтра';
        else if (task.date === dateToStr(yesterday)) label = 'Вчера';
        else {
            label = new Date(`${task.date}T00:00`).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'short'
            });
        }
        return task.time ? `${label}, ${task.time}` : label;
    }

    // ---------- Отрисовка ----------
    function render() {
        updateCounters();

        let visible = tasks.filter(t => {
            if (currentFilter === 'today') return isToday(t) && !t.completed;
            if (currentFilter === 'overdue') return isOverdue(t);
            if (currentFilter === 'done') return t.completed;
            return true;
        });

        visible.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            if (sortSelect.value === 'deadline') {
                const da = getDeadline(a);
                const db = getDeadline(b);
                if (da && db) return da - db;
                if (da) return -1;
                if (db) return 1;
            }
            return a.createdAt - b.createdAt;
        });

        listTitle.textContent = FILTER_TITLES[currentFilter];
        taskList.innerHTML = '';
        visible.forEach(t => taskList.appendChild(createTaskElement(t)));
        emptyMessage.hidden = visible.length > 0;
    }

    function updateCounters() {
        document.getElementById('count-all').textContent = tasks.length;
        document.getElementById('count-today').textContent =
            tasks.filter(t => isToday(t) && !t.completed).length;
        document.getElementById('count-overdue').textContent = tasks.filter(isOverdue).length;
        document.getElementById('count-done').textContent = tasks.filter(t => t.completed).length;
    }

    function createTaskElement(task) {
        const li = document.createElement('li');
        li.className = 'task-item';
        li.dataset.id = task.id;
        if (task.completed) li.classList.add('completed');

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'task-checkbox';
        checkbox.checked = task.completed;

        const body = document.createElement('div');
        body.className = 'task-body';

        const text = document.createElement('span');
        text.className = 'task-text';
        text.textContent = task.text;
        body.appendChild(text);

        if (task.date) {
            const chip = document.createElement('span');
            chip.className = 'deadline-chip';
            if (isOverdue(task)) chip.classList.add('overdue');
            else if (isToday(task) && !task.completed) chip.classList.add('today');
            chip.textContent = '📅 ' + formatDeadline(task) + (isOverdue(task) ? ' · просрочено' : '');
            body.appendChild(chip);
        }

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'delete-task-btn';
        deleteBtn.setAttribute('aria-label', 'Удалить задачу');
        deleteBtn.textContent = '✕';

        li.append(checkbox, body, deleteBtn);
        return li;
    }

    // ---------- Хранилище ----------
    function saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(tasks));
    }

    function loadTasks() {
        let saved;
        try {
            saved = JSON.parse(localStorage.getItem('tasks')) || [];
        } catch {
            saved = [];
        }
        // Совместимость со старым форматом (только text и completed)
        return saved.map((t, i) => ({
            id: t.id || Date.now().toString(36) + i,
            text: t.text,
            completed: !!t.completed,
            date: t.date || '',
            time: t.time || '',
            createdAt: t.createdAt || Date.now() + i
        }));
    }
});