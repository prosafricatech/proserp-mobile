// Every kind of record the outbox can keep registers itself in a module imported here, so that
// records saved in an earlier session can be checked and sent at start-up, before their screen
// is opened (App.tsx imports this file).
import './screens/bioProduction/rounds/outboxKinds';
