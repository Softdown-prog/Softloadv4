import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { diagnoseTemplate, MAX_TEMPLATE_BYTES, type TemplateDiagnosis } from './diagnose-template';

@Component({
  standalone: true,
  selector: 'sl-migration-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './migration-panel.html',
  styleUrl: './migration-panel.css',
})
export class MigrationPanel {
  readonly result = signal<TemplateDiagnosis | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly isV4 = (version: string): boolean => version === '4' || version.startsWith('4.');
  readonly isV5 = (version: string): boolean => version === '5' || version.startsWith('5.');
  private generation = 0;

  async select(input: HTMLInputElement): Promise<void> {
    const file = input.files?.item(0);
    const generation = ++this.generation;
    this.result.set(null);
    this.error.set('');
    this.busy.set(false);
    if (!file) return;
    input.value = '';
    if (file.size === 0 || file.size > MAX_TEMPLATE_BYTES) {
      this.error.set('Escolha um arquivo XML não vazio, de até 2 MB.');
      return;
    }

    this.busy.set(true);
    try {
      const bytes = await file.arrayBuffer();
      if (generation !== this.generation) return;
      let xml: string;
      try {
        xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        throw new Error('O laboratório aceita XML codificado em UTF-8.');
      }
      this.result.set(diagnoseTemplate(xml));
    } catch (error) {
      if (generation === this.generation) {
        this.error.set(error instanceof Error ? error.message : 'Não foi possível ler o arquivo.');
      }
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
