import './shell.js?v=20261130-release-audit';
import './workbench.js?v=true-false-v1';
import {adminWorkspace} from '../admin-app.js?v=20261204-exams-production-v1';
import {createPaymentUI} from './payment-ui.js?v=20261202-fee-ledger';
adminWorkspace.installPaymentForm(createPaymentUI);
import {initDesk} from '../admin-desk.js?v=20261204-exams-production-v1';
initDesk(adminWorkspace);
