const API_URL = '/api/konnach';

let clients = [];
let activeClient = null;
let currentTransType = 'took'; // 'took' or 'gave'

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadSummary();
    loadClients();
});

async function loadSummary() {
    try {
        const response = await fetch(`${API_URL}/summary`);
        const data = await response.json();
        document.getElementById('summaryTotalTook').innerText = `${(data.total_took || 0).toFixed(1)} درهم`;
        document.getElementById('summaryTotalGave').innerText = `${(data.total_gave || 0).toFixed(1)} درهم`;
    } catch (err) {
        console.error("Summary error:", err);
    }
}

async function loadClients() {
    try {
        const response = await fetch(`${API_URL}/clients`);
        clients = await response.json();
        renderClients(clients);
    } catch (err) {
        console.error("Load clients error:", err);
    }
}

function renderClients(list) {
    const container = document.getElementById('clientList');
    if (list.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #94a3b8;">
                <i class="fas fa-users-slash" style="font-size: 3rem; margin-bottom: 15px; opacity: 0.2;"></i>
                <p>لا يوجد زبناء بعد</p>
            </div>
        `;
        return;
    }

    container.innerHTML = list.map(c => `
        <div class="client-item">
            <div style="display:flex; align-items:center; flex:1; cursor:pointer;" onclick="showDetail(${c.id})">
                <div class="client-avatar">${c.name.charAt(0).toUpperCase()}</div>
                <div class="client-info">
                    <div class="client-name">${c.name}</div>
                    <div class="client-sub">اليوم</div>
                </div>
                <div class="client-balance">
                    <div class="balance-val ${c.total_balance >= 0 ? 'value-gave' : 'value-took'}">
                        ${Math.abs(c.total_balance).toFixed(1)} درهم
                    </div>
                    <div style="font-size: 0.65rem; color: #94a3b8;">${c.total_balance >= 0 ? 'لي سـال' : 'لي عـطيت'}</div>
                </div>
            </div>
            <button class="btn-del-trans" onclick="event.stopPropagation(); deleteClientById(${c.id}, '${c.name.replace(/'/g, "\\'")}')" title="حذف الزبون" style="margin-right:10px;">
                <i class="fas fa-trash-alt"></i>
            </button>
        </div>
    `).join('');
}

function filterClients() {
    const q = document.getElementById('clientSearch').value.toLowerCase();
    const filtered = clients.filter(c => c.name.toLowerCase().includes(q));
    renderClients(filtered);
}

// --- Detail View ---
async function showDetail(clientId) {
    activeClient = clients.find(c => c.id === clientId);
    if (!activeClient) return;

    document.getElementById('activeClientName').innerText = activeClient.name;
    document.getElementById('activeClientBalance').innerText = `${activeClient.total_balance.toFixed(1)} درهم`;

    document.getElementById('listView').style.display = 'none';
    document.getElementById('detailView').style.display = 'flex';

    loadTransactions(clientId);
}

function hideDetail() {
    activeClient = null;
    document.getElementById('detailView').style.display = 'none';
    document.getElementById('listView').style.display = 'block';
    loadClients(); // Refresh list to update balances
    loadSummary();
}

async function loadTransactions(clientId) {
    const container = document.getElementById('ledgerContent');
    container.innerHTML = '<div style="text-align:center; padding:20px;"><i class="fas fa-spinner fa-spin"></i></div>';

    try {
        const response = await fetch(`${API_URL}/transactions/${clientId}`);
        const transactions = await response.json();

        if (transactions.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px; color: #94a3b8;">
                    <img src="https://cdn-icons-png.flaticon.com/512/1057/1057210.png" style="width: 80px; opacity: 0.2; margin-bottom:15px;">
                    <p>لا توجد أي معاملة</p>
                </div>
            `;
            return;
        }

        container.innerHTML = transactions.map(t => {
            const isTook = t.type === 'took';
            const date = new Date(t.date);
            const dateStr = `اليوم مع ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;

            return `
                <div class="ledger-item">
                    <div class="ledger-info">
                        <span class="ledger-note">${t.note || (isTook ? 'خدا كريدي' : 'خلص لي')}</span>
                        <span class="ledger-date">${dateStr}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 15px;">
                        <div class="ledger-amount ${isTook ? 'value-took' : 'value-gave'}">
                            ${isTook ? '↑' : '↓'} ${t.amount.toFixed(1)} درهم
                        </div>
                        <button class="btn-del-trans" onclick="deleteTransaction(${t.id})" title="حذف">
                            <i class="fas fa-trash-alt"></i> X
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error("Load transactions error:", err);
    }
}

async function deleteTransaction(id) {
    if (!confirm('هل أنت متأكد من حذف هذه المعاملة؟')) return;
    try {
        const response = await fetch(`${API_URL}/transactions/${id}`, { method: 'DELETE' });
        if (response.ok) {
            loadTransactions(activeClient.id);
            // Refresh balance
            const cResp = await fetch(`${API_URL}/clients`);
            clients = await cResp.json();
            const updated = clients.find(c => c.id === activeClient.id);
            if (updated) {
                activeClient = updated;
                document.getElementById('activeClientBalance').innerText = `${activeClient.total_balance.toFixed(1)} درهم`;
            }
        }
    } catch (err) {
        console.error("Delete transaction error:", err);
    }
}

async function deleteClient() {
    if (!activeClient) return;
    await deleteClientById(activeClient.id, activeClient.name);
}

async function deleteClientById(id, name) {
    if (!confirm(`هل أنت متأكد من حذف الزبون "${name}" وجميع معاملاته؟`)) return;
    try {
        const response = await fetch(`${API_URL}/clients/${id}`, { method: 'DELETE' });
        if (response.ok) {
            if (activeClient && activeClient.id === id) {
                hideDetail();
            } else {
                loadClients();
                loadSummary();
            }
        }
    } catch (err) {
        console.error("Delete client error:", err);
    }
}

async function clearKonnach() {
    if (!confirm("هل أنت متأكد من مسح جميع بيانات الكوناش (الزبناء والمعاملات)؟ هذه العملية لا يمكن التراجع عنها.")) return;
    try {
        const response = await fetch(`${API_URL}/clear`, { method: 'DELETE' });
        if (response.ok) {
            loadClients();
            loadSummary();
        }
    } catch (err) {
        console.error("Clear konnach error:", err);
    }
}

// --- Modals ---
function showAddClientModal() {
    document.getElementById('clientModal').style.display = 'flex';
    setTimeout(() => {
        const input = document.getElementById('newName');
        input.focus();
        input.select();
    }, 150);
}

function showTransactionModal(type) {
    currentTransType = type;
    const title = type === 'took' ? ' أعطيت(كريدي)' : ' (دفع لي)خديت';
    const btn = document.getElementById('btnSaveTrans');

    document.getElementById('transModalTitle').innerText = title;
    btn.innerText = 'حفظ المعاملة';
    btn.style.background = (type === 'took' ? '#10b981' : '#ef4444');
    btn.style.color = '#fff';

    document.getElementById('transactionModal').style.display = 'flex';
    setTimeout(() => {
        const input = document.getElementById('transAmount');
        input.focus();
        input.select();
    }, 150);
}

function closeModals() {
    document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
}

async function saveClient() {
    const name = document.getElementById('newName').value;
    const phone = document.getElementById('newPhone').value;

    if (!name) return alert('يرجى إدخال الاسم');

    try {
        const response = await fetch(`${API_URL}/clients`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone })
        });

        if (response.ok) {
            closeModals();
            loadClients();
            document.getElementById('newName').value = '';
            document.getElementById('newPhone').value = '';
        } else {
            console.error("Server error:", await response.text());
            alert('حدث خطأ أثناء حفظ الزبون');
        }
    } catch (err) {
        console.error("Save client error:", err);
        alert('حدث خطأ أثناء الاتصال بالخادم');
    }
}

async function saveTransaction() {
    const amount = parseFloat(document.getElementById('transAmount').value);
    const note = document.getElementById('transNote').value;

    if (!amount || amount <= 0) return alert('يرجى إدخال مبلغ صحيح');

    try {
        const response = await fetch(`${API_URL}/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                client_id: activeClient.id,
                type: currentTransType,
                amount: amount,
                note: note
            })
        });

        if (response.ok) {
            closeModals();
            document.getElementById('transAmount').value = '';
            document.getElementById('transNote').value = '';

            // Re-fetch client data to get updated balance
            const cResp = await fetch(`${API_URL}/clients`);
            clients = await cResp.json();
            const updated = clients.find(c => c.id === activeClient.id);
            if (updated) {
                activeClient = updated;
                document.getElementById('activeClientBalance').innerText = `${activeClient.total_balance.toFixed(1)} درهم`;
            }

            loadTransactions(activeClient.id);
        }
    } catch (err) {
        console.error("Save transaction error:", err);
    }
}

function callClient() {
    if (activeClient && activeClient.phone) {
        window.open(`tel:${activeClient.phone}`);
    } else {
        alert('لا يوجد رقم هاتف لهذا الزبون');
    }
}
