// Поломка одного экрана не гасит всё приложение: навигация остаётся, экран можно открыть заново.
import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ at: string; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  // другой адрес: пробуем снова
  componentDidUpdate(old: { at: string }) { if (old.at !== this.props.at && this.state.broken) this.setState({ broken: false }) }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="page"><div className="empty" role="alert">
        <h1 className="page__title">Экран не открылся</h1>
        <p>Прогресс сохранён. Обнови страницу, чаще всего этого хватает.</p>
        <button className="btn btn--primary" type="button" onClick={() => location.reload()}>Обновить страницу</button>
      </div></div>
    )
  }
}
