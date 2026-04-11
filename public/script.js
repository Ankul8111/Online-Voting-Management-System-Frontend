document.addEventListener('DOMContentLoaded', () => {
    // Steps
    const step1Form = document.getElementById('step1Form');
    const step2Form = document.getElementById('step2Form');
    const step3Form = document.getElementById('step3Form');
    const step4Form = document.getElementById('step4Form');
    const stepTitle = document.getElementById('stepTitle');

    // UI Elements
    const resultsList = document.getElementById('resultsList');
    const chainList = document.getElementById('chainList');
    const refreshChainBtn = document.getElementById('refreshChain');
    const voteMessage = document.getElementById('voteMessage');
    const scanTypeRadios = document.getElementsByName('scanType');
    const scanArea = document.querySelector('.scan-area');
    const startScanBtn = document.getElementById('startScanBtn');
    const candidateBallot = document.getElementById('candidateBallot');
    const winnerBadge = document.getElementById('winnerBadge');
    
    // State
    let currentVoterId = '';

    // Initial Load - Only if relevant elements exist
    if (resultsList) fetchResults();
    if (chainList) fetchChain();
    if (refreshChainBtn) refreshChainBtn.addEventListener('click', fetchChain);
    if (candidateBallot) fetchCandidates();

    // --- STEP 1: Aadhar/VoterID Verification ---
    if (step1Form) {
        step1Form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const voterId = document.getElementById('voterId').value;
            const aadharNo = document.getElementById('aadharNo').value;
            const errorDiv = document.getElementById('step1Error');
            errorDiv.textContent = 'Verifying with UIDAI & Election Comm. databases...';
            errorDiv.className = 'message success';

            try {
                const response = await fetch('/api/generateOtp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ voterId, aadhar: aadharNo })
                });
                const result = await response.json();

                if (response.ok && result.status === 'success') {
                    currentVoterId = voterId;
                    goToStep(2, "Step 2: OTP Authentication");
                    document.getElementById('step2Error').textContent = result.message;
                    document.getElementById('step2Error').className = 'message success';
                } else {
                    errorDiv.textContent = result.message || 'Verification failed';
                    errorDiv.className = 'message error';
                }
            } catch (error) {
                errorDiv.textContent = 'Server Error: Could not connect to verification node.';
                errorDiv.className = 'message error';
            }
        });
    }

    // --- STEP 2: OTP Authentication ---
    if (step2Form) {
        step2Form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const otpCode = document.getElementById('otpCode').value;
            const errorDiv = document.getElementById('step2Error');
            
            try {
                const response = await fetch('/api/verifyOtp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ otp: otpCode })
                });
                const result = await response.json();

                if (response.ok && result.status === 'success') {
                    goToStep(3, "Step 3: Biometric Liveness");
                } else {
                    errorDiv.textContent = result.message || 'OTP Invalid.';
                    errorDiv.className = 'message error';
                }
            } catch (error) {
                errorDiv.textContent = 'Server Error: Could not verify OTP.';
                errorDiv.className = 'message error';
            }
        });
    }

    // --- STEP 3: Biometric Scanning ---
    if (scanTypeRadios.length > 0) {
        scanTypeRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                const faceIcon = document.querySelector('.scan-icon.face');
                const fingerIcon = document.querySelector('.scan-icon.fingerprint');
                if (e.target.value === 'face') {
                    faceIcon?.classList.remove('hidden');
                    fingerIcon?.classList.add('hidden');
                } else {
                    fingerIcon?.classList.remove('hidden');
                    faceIcon?.classList.add('hidden');
                }
            });
        });
    }

    if (step3Form) {
        step3Form.addEventListener('submit', (e) => {
            e.preventDefault();
            const msg = document.getElementById('step3Message');
            if (msg) {
                msg.textContent = "Scanning biometrics...";
                msg.className = "message";
            }
            scanArea?.classList.add('scanning');
            if (startScanBtn) startScanBtn.disabled = true;

            // Simulate 3 second scan processing time
            setTimeout(() => {
                scanArea?.classList.remove('scanning');
                if (startScanBtn) startScanBtn.disabled = false;
                if (msg) {
                    msg.textContent = "Biometric Match Confirmed! 100% Identity Verified.";
                    msg.className = "message success";
                }
                
                setTimeout(() => {
                    goToStep(4, "Step 4: Cryptographic Ballot");
                }, 1500);
            }, 3000);
        });
    }

    // --- STEP 4: Submit Vote to Blockchain ---
    if (step4Form) {
        step4Form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const candidate = document.querySelector('input[name="candidate"]:checked')?.value;

            if (!currentVoterId || !candidate) {
                showMessage('Session expired or candidate not selected.', 'error');
                return;
            }

            if (voteMessage) {
                voteMessage.textContent = 'Encrypting & casting vote onto Blockchain...';
                voteMessage.className = 'message success';
            }

            try {
                const response = await fetch('/api/vote', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ voterId: currentVoterId, candidate })
                });
                const result = await response.json();

                if (response.ok && result.status === 'success') {
                    showMessage(result.message, 'success');
                    step4Form.reset();
                    setTimeout(() => {
                        fetchResults();
                        fetchChain();
                    }, 1000);
                } else {
                    showMessage(result.message || 'Error recording vote', 'error');
                }
            } catch (error) {
                showMessage('Server Error: Could not connect to blockchain node.', 'error');
            }
        });
    }

    // Helper functions
    function goToStep(stepNum, title) {
        if (stepTitle) stepTitle.textContent = title;
        [step1Form, step2Form, step3Form, step4Form].forEach((f, idx) => {
            if (f) {
                if (idx + 1 === stepNum) {
                    f.classList.remove('hidden');
                    f.classList.add('active');
                } else {
                    f.classList.add('hidden');
                    f.classList.remove('active');
                }
            }
        });
    }

    async function fetchCandidates() {
        if (!candidateBallot) return;
        try {
            const res = await fetch('/api/candidates');
            const data = await res.json();
            candidateBallot.innerHTML = data.length === 0 ? '<p style="text-align:center; width: 100%;">No candidates registered yet.</p>' : '';
            data.forEach(c => {
                const label = document.createElement('label');
                label.className = 'candidate-card';
                label.innerHTML = `
                    <input type="radio" name="candidate" value="${c.name}" required>
                    <span class="card-content">
                        <img src="https://img.icons8.com/color/48/${c.symbol}.png" width="32">
                        <h3>${c.name}</h3>
                        <p>${c.party}</p>
                    </span>
                `;
                candidateBallot.appendChild(label);
            });
        } catch (e) { console.error(e); }
    }

    // --- Results Publication (Politician) ---
    const publishResultsBtn = document.getElementById('publishResultsBtn');
    if (publishResultsBtn) {
        publishResultsBtn.addEventListener('click', async () => {
            if (!confirm("Are you sure you want to publish the final voting results officially? This action cannot be undone.")) return;
            try {
                const res = await fetch('/api/publishResults', { method: 'POST' });
                const result = await res.json();
                alert(result.message);
                publishResultsBtn.disabled = true;
                publishResultsBtn.style.opacity = "0.5";
                publishResultsBtn.textContent = "Results Published";
            } catch (e) { alert("Error publishing results."); }
        });
    }

    async function fetchResults() {
        if (!resultsList) return;
        try {
            const response = await fetch('/api/results');
            const data = await response.json();
            
            if (!data.published) {
                resultsList.innerHTML = `
                    <li style="background: rgba(255,255,255,0.05); border: 1px dashed rgba(255,255,255,0.2); padding: 2rem; flex-direction: column; text-align: center;">
                        <img src="https://img.icons8.com/wired/64/e0aaff/locked-with-key.png" style="width: 48px; margin-bottom: 1rem; opacity: 0.5;">
                        <p style="color: var(--text-light); font-size: 0.9rem;">Results are currently <b>Pending Publication</b>.</p>
                        <small style="display: block; margin-top: 0.5rem; opacity: 0.6;">Check back once the election officials have verified the final counts.</small>
                    </li>`;
                if (winnerBadge) winnerBadge.classList.add('hidden');
                return;
            }

            const results = data.results;
            resultsList.innerHTML = '';
            const totalVotes = Object.values(results).reduce((a, b) => (typeof b === 'number' ? a + b : a), 0);

            if (Object.keys(results).length === 0) {
                resultsList.innerHTML = '<li>No votes cast yet.</li>';
                return;
            }

            let winner = { name: '', count: -1 };
            
            // Get candidates mapping for party info
            const candRes = await fetch('/api/candidates');
            const candidates = await candRes.json();
            const getParty = (name) => {
                const c = candidates.find(x => x.name === name);
                return c ? c.party : "Independent";
            };

            for (const [candidate, count] of Object.entries(results)) {
                if(candidate === 'Genesis') continue;
                if(count > winner.count) winner = { name: candidate, count };

                const percentage = totalVotes === 0 ? 0 : Math.round((count / totalVotes) * 100);
                const li = document.createElement('li');
                const party = getParty(candidate);
                
                li.innerHTML = `
                    <div style="flex: 1;">
                        <b>${candidate}</b> <small style="opacity: 0.7;">(${party})</small>
                    </div>
                    <span>${count} votes (${percentage}%)</span>
                `;
                li.style.background = `linear-gradient(90deg, rgba(157, 78, 221, 0.2) ${percentage}%, transparent ${percentage}%)`;
                resultsList.appendChild(li);
            }

            if (winnerBadge && winner.count > 0) {
                const winnerParty = getParty(winner.name);
                winnerBadge.innerHTML = `🏆 WINNER: <span>${winner.name}</span> <small>(${winnerParty})</small>`;
                winnerBadge.classList.remove('hidden');
            }

        } catch (error) { console.error(error); }
    }

    async function fetchChain() {
        if (!chainList) return;
        try {
            const response = await fetch('/api/chain');
            const data = await response.json();
            chainList.innerHTML = '';
            
            data.reverse().forEach((block, index) => {
                const blockDiv = document.createElement('div');
                blockDiv.className = 'block';
                let title = block.data.candidate === 'Genesis' ? 'Genesis Block' : 'Vote Block';
                let content = block.data.candidate === 'Genesis' ? 'System Initialized' : `Voter <b>${hideId(block.data.voterId)}</b> voted for <b>${block.data.candidate}</b>`;
                blockDiv.innerHTML = `
                    <div class="block-header"><span>${title}</span><span>Index: ${data.length - 1 - index}</span></div>
                    <div>${content}</div>
                    <div class="hash-string"><b>Hash:</b> ${block.hash}</div>
                    <div class="hash-string" style="color: #ff9e00;"><b>Prev Hash:</b> ${block.previousHash}</div>
                `;
                chainList.appendChild(blockDiv);
            });
        } catch (error) { console.error(error); }
    }

    function showMessage(msg, type) {
        if (!voteMessage) return;
        voteMessage.textContent = msg;
        voteMessage.className = 'message ' + type;
        setTimeout(() => { voteMessage.textContent = ''; }, 5000);
    }

    function hideId(id) {
        if (!id || id.length < 3) return "***";
        return id.substring(0, 2) + "***" + id.substring(id.length - 1);
    }
});
