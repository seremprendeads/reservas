export interface SpaDemoTemplate {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  templateUrl: string;
}

export const SPA_DEMO_TEMPLATES: SpaDemoTemplate[] = [
  {
    id: 'centrado',
    title: 'Spa · Cabecera centrada',
    description: 'Título, texto y botones centrados sobre la imagen de fondo.',
    thumbnailUrl: '/demo-templates/spa/demo-spa-centrado.jpg',
    templateUrl: '/demo-templates/spa/plantilla-spa-centrado.json',
  },
  {
    id: 'con-video',
    title: 'Spa · Con video',
    description: 'Cabecera centrada con un video de YouTube integrado.',
    thumbnailUrl: '/demo-templates/spa/demo-spa-con-video.jpg',
    templateUrl: '/demo-templates/spa/plantilla-spa-con-video.json',
  },
  {
    id: 'imagen-costado',
    title: 'Spa · Imagen al costado',
    description: 'Texto a la izquierda e imagen destacada a la derecha.',
    thumbnailUrl: '/demo-templates/spa/demo-spa-imagen-costado.jpg',
    templateUrl: '/demo-templates/spa/plantilla-spa-imagen-costado.json',
  },
];
