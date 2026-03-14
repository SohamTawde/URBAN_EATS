document.addEventListener('DOMContentLoaded', () => {
    loadJobs();
    
    // Setup Modal interactions
    const bgModal = document.getElementById('applicationModal');
    const btnClose = document.getElementById('closeApplicationBtn');
    const btnCancel = document.getElementById('cancelApplicationBtn');
    const fileInput = document.getElementById('applicantCv');
    const fileDisplay = document.getElementById('fileNameDisplay');
    const dropZone = document.getElementById('dropZone');

    const closeModal = () => {
        bgModal.classList.add('hidden');
        bgModal.classList.remove('flex');
        document.getElementById('applicationForm').reset();
        fileDisplay.textContent = 'PDF, DOC, DOCX up to 10MB';
    };

    btnClose.addEventListener('click', closeModal);
    btnCancel.addEventListener('click', closeModal);

    // File input visual feedback
    fileInput.addEventListener('change', (e) => {
        if(e.target.files.length > 0) {
            fileDisplay.textContent = 'Selected: ' + e.target.files[0].name;
            fileDisplay.classList.add('text-primary');
            fileDisplay.classList.remove('text-zinc-500');
        } else {
            fileDisplay.textContent = 'PDF, DOC, DOCX up to 10MB';
            fileDisplay.classList.remove('text-primary');
            fileDisplay.classList.add('text-zinc-500');
        }
    });

    // Form Submittion
    document.getElementById('applicationForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        
        const btnText = document.getElementById('submitText');
        const spinner = document.getElementById('submitSpinner');
        btnText.textContent = 'Submitting...';
        spinner.classList.remove('hidden');

        try {
            const res = await fetch('/api/jobs/apply', {
                method: 'POST',
                body: formData // Browser sets multipart/form-data boundary automatically
            });

            if (res.ok) {
                window.showAlert('Success', 'Application submitted successfully!');
                closeModal();
            } else {
                const text = await res.text();
                window.showAlert('Error', 'Failed to submit: ' + text);
            }
        } catch (err) {
            console.error(err);
            window.showAlert('Error', 'An error occurred while submitting.');
        } finally {
            btnText.textContent = 'Submit Application';
            spinner.classList.add('hidden');
        }
    });
});

async function loadJobs() {
    const list = document.getElementById('jobListings');
    const loader = document.getElementById('jobsLoading');
    
    try {
        const res = await fetch('/api/jobs');
        if (!res.ok) throw new Error('Failed to fetch jobs');
        
        const jobs = await res.json();
        loader.classList.add('hidden');
        
        if (jobs.length === 0) {
            list.innerHTML = `
                <div class="bg-white dark:bg-zinc-900 border dark:border-zinc-800 rounded-2xl p-12 text-center shadow-sm">
                    <div class="text-4xl mb-4">🍳</div>
                    <h3 class="text-xl font-bold mb-2">No Open Positions Right Now</h3>
                    <p class="text-zinc-500">Please check back later or drop off your resume in person at our restaurant.</p>
                </div>`;
            return;
        }

        list.innerHTML = jobs.map(job => `
            <div class="glass border dark:border-zinc-800 rounded-3xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                <div>
                    <h3 class="text-2xl font-bold text-zinc-800 dark:text-zinc-100 mb-2">${escapeHtml(job.title)}</h3>
                    <p class="text-zinc-600 dark:text-zinc-400 mb-5 max-w-2xl leading-relaxed">${escapeHtml(job.description)}</p>
                    <div class="flex flex-wrap gap-3 text-sm">
                        <span class="px-4 py-1.5 bg-zinc-100/80 dark:bg-zinc-800/80 rounded-full font-medium text-zinc-700 dark:text-zinc-300 border dark:border-zinc-700 shadow-sm backdrop-blur-sm">📌 ${escapeHtml(job.requiredSkills)}</span>
                        <span class="px-4 py-1.5 bg-green-50/80 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full font-medium border border-green-200 dark:border-green-800/40 shadow-sm backdrop-blur-sm">✓ Actively Hiring</span>
                    </div>
                </div>
                <div class="shrink-0 flex items-center justify-start md:justify-end mt-4 md:mt-0">
                    <button onclick="openApplyModal('${escapeHtml(job.title)}')" class="px-8 py-3.5 bg-gradient-to-r from-primary to-rose-700 text-white font-bold rounded-2xl hover:opacity-90 hover:shadow-lg transform active:scale-95 transition-all w-full md:w-auto">
                        Apply Now
                    </button>
                </div>
            </div>
        `).join('');

    } catch (err) {
        console.error(err);
        list.innerHTML = '<div class="text-red-500 p-4 bg-red-50 rounded-xl">Error loading open positions.</div>';
    }
}

function openApplyModal(title) {
    document.getElementById('modalJobTitle').textContent = `Apply for ${title}`;
    document.getElementById('applyPositionName').value = title;
    
    const bgModal = document.getElementById('applicationModal');
    bgModal.classList.remove('hidden');
    bgModal.classList.add('flex');
}

function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}
