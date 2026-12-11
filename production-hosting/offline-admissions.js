const admissionKey = value => String(value ?? '').trim().toUpperCase();

export function nextAdmissionNumber(entries) {
    let largest = 0;
    for (const { id, data } of entries) {
        // Renumbering an offline record leaves its immutable Firestore ID behind.
        const oldId = /^offline_(\d+)(?:~\d+)?$/.exec(id)?.[1];
        const assigned = /\d+/.exec(String(data.admissionNumber || ''))?.[0];
        for (const value of [oldId, assigned]) {
            const number = Number(value);
            if (Number.isSafeInteger(number) && number < 999999999) {
                largest = Math.max(largest, number);
            }
        }
    }
    return String(largest + 1).padStart(3, '0');
}

export class AdmissionNumberInUse extends Error {
    constructor(number, suggestion) {
        super('Admission number ' + number + ' is already assigned. Choose another number.');
        this.suggestion = suggestion;
    }
}

export async function saveOfflineAdmission({ data, uid, records, reference, transact, assertSession }) {
    const number = admissionKey(data.admissionNumber);
    const suggested = nextAdmissionNumber(records);
    if (records.some(row => admissionKey(row.data.admissionNumber) === number)) {
        throw new AdmissionNumberInUse(data.admissionNumber, suggested);
    }

    // All offline saves for the same number walk the same slots in the same
    // order, including concurrent tabs. Read occupied slots before writing.
    const stem = 'offline_' + encodeURIComponent(number);
    return transact(async transaction => {
        assertSession();
        for (let slot = 0; slot < 12; slot++) {
            const id = slot ? stem + '~' + slot : stem;
            const target = reference(id);
            const existing = await transaction.get(target);
            if (existing.exists()) {
                const current = existing.data() || {};
                if (admissionKey(current.admissionNumber) === number) {
                    throw new AdmissionNumberInUse(data.admissionNumber, nextAdmissionNumber([...records, { id, data: current }]));
                }
                continue;
            }
            assertSession();
            transaction.set(target, { ...data, createdBy: uid });
            return target;
        }
        throw new Error('Choose a different admission number. This number has too many old record IDs.');
    });
}
