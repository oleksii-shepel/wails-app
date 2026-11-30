import { ElementRef } from '@angular/core';
import { PaneDetailsComponent } from './pane-details.component';
import { PARENT_ENTRY_PATH } from './file-entry.component';
import { FileType, type FileInfo } from '../shared/protocol';

function entry(path: string, size: number, modified = 1): FileInfo {
  return {
    name: path.split('/').pop() || path,
    path,
    type: FileType.FILE,
    size,
    modified,
    created: modified,
    accessed: modified,
    permissions: '',
    isHidden: false,
    isSymlink: false,
  };
}

describe('PaneDetailsComponent performance model', () => {
  it('restores the parent row to the top after it leaves the virtual window', async () => {
    const component = new PaneDetailsComponent(
      { runOutsideAngular: (fn: () => void) => fn() } as any,
      { markForCheck() {} } as any,
    );
    component.entries = [
      { ...entry(PARENT_ENTRY_PATH, 0), name: '..', type: FileType.DIRECTORY },
      ...Array.from({ length: 500 }, (_, index) => entry(`/file-${index}`, index)),
    ];
    const body = document.createElement('div');
    body.style.cssText = 'height: 300px; overflow: auto';
    const spacer = document.createElement('div');
    spacer.style.height = '14000px';
    body.append(spacer);
    document.body.append(body);
    component.detailsBodyRef = new ElementRef(body);
    const scroll = async (top: number) => {
      const updated = new Promise<void>(resolve => {
        const subscription = component.viewportChange.subscribe(() => {
          subscription.unsubscribe();
          resolve();
        });
      });
      body.scrollTop = top;
      await updated;
    };
    try {
      component.ngAfterViewInit();
      await scroll(6000);
      expect(component.visibleEntries.some(item => item.path === PARENT_ENTRY_PATH)).toBeFalse();

      await scroll(0);
      expect(component.virtualWindowTop).toBe(0);
      expect(component.visibleEntries[0]?.path).toBe(PARENT_ENTRY_PATH);

      await scroll(6000);
      component.scrollToPath(PARENT_ENTRY_PATH);
      expect(body.scrollTop).toBe(0);
      expect(component.virtualWindowTop).toBe(0);
      expect(component.visibleEntries[0]?.path).toBe(PARENT_ENTRY_PATH);
    } finally {
      component.ngOnDestroy();
      body.remove();
    }
  });

  it('caches formatted values per immutable entry object', () => {
    const component = new PaneDetailsComponent(
      { runOutsideAngular: (fn: () => void) => fn() } as any,
      { markForCheck() {} } as any,
    );
    const value = entry('/a.txt', 1024, 10);
    const size = (component as any).defaultColumns.find((c: any) => c.field === 'size');

    expect(component.getCellValue(value, size)).toBe('1 KB');
    const cache = (component as any).formattedValueCache.get(value);
    expect(cache.get('size').value).toBe('1 KB');
    expect(component.getCellValue(value, size)).toBe('1 KB');
  });

  it('applies independent visibility and order configuration', () => {
    const component = new PaneDetailsComponent(
      { runOutsideAngular: (fn: () => void) => fn() } as any,
      { markForCheck() {} } as any,
    );
    component.columnConfiguration = {
      columns: [
        { key: 'type', order: 0 },
        { key: 'name', order: 1 },
        { key: 'size', visible: false },
      ],
    };

    (component as any).refreshColumnState();
    expect(component.activeColumns.map(column => column.field)).toEqual([
      'type',
      'name',
      'modified',
      'created',
      'accessed',
      'owner',
      'attributes',
      'permissions',
      'isHidden',
      'isSymlink',
    ]);
  });

  it('keeps Details virtualization on the shared VirtualCollection engine', () => {
    const source = PaneDetailsComponent.toString();
    expect(source).toBeTruthy();
    const component = new PaneDetailsComponent(
      { runOutsideAngular: (fn: () => void) => fn() } as any,
      { markForCheck() {} } as any,
    );
    expect((component as any).virtualCollection).toBeDefined();
  });
});
