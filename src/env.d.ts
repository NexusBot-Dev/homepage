/// <reference types="astro/client" />
declare module '@fontsource-variable/*';
declare namespace App {
  interface Locals {
    /** Sprachkürzel aus der Adresse, von src/middleware.ts geprüft */
    lang?: import('./i18n/config').Lang;
  }
}