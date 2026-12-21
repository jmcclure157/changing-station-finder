import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanName } from '../lib/kidName'
import { KidHeadline } from './KidHeadline'

describe('KidHeadline', () => {
  beforeEach(() => localStorage.clear())

  it('starts with "this little one" and lets you set a name that is remembered', () => {
    const { unmount } = render(<KidHeadline />)
    expect(screen.getByRole('heading')).toHaveTextContent('Where can I change this little one?')

    fireEvent.click(screen.getByRole('button', { name: /Add your little one/ }))
    const input = screen.getByLabelText("Your little one's name")
    expect(input).toHaveAttribute('placeholder', 'e.g. Rocky')
    fireEvent.change(input, { target: { value: '  Rocky ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('heading')).toHaveTextContent('Where can I change Rocky?')

    unmount()
    render(<KidHeadline />)
    expect(screen.getByRole('heading')).toHaveTextContent('Where can I change Rocky?')
  })

  it('goes back to "this little one" when cleared', () => {
    localStorage.setItem('csf.kidName.v1', 'Rocky')
    render(<KidHeadline />)
    fireEvent.click(screen.getByRole('button', { name: /currently Rocky/ }))
    fireEvent.change(screen.getByLabelText("Your little one's name"), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('heading')).toHaveTextContent('this little one')
    expect(localStorage.getItem('csf.kidName.v1')).toBeNull()
  })

  it('cleans up names', () => {
    expect(cleanName('  Rocky   Balboa ')).toBe('Rocky Balboa')
    expect(cleanName('x'.repeat(40))).toHaveLength(24)
  })
})
